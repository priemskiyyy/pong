---
name: explain-deliveries
description: "Use when sending with `@priemskiyyy/pong` inside a transaction, when setting up its Postgres store and its worker, when somebody did not get a message or got it late, and when deciding whether to send again. Explains every outcome: `pending`, `submitted`, `delivered`, `dropped`, `skipped`, `failed` and `indeterminate`. Not for describing a notification, and not for writing a channel."
metadata:
  purpose: "Teach how to get a message from a commit to a provider, and how to find out what became of it, so that nobody guesses, nobody takes `submitted` for arrived, and nobody sends a second time what may have arrived."
  type: core
  library: "@priemskiyyy/pong"
  library_version: "0.1.0"
sources:
  - src/types/Outcome.ts
  - src/types/Explained.ts
  - src/types/Queued.ts
  - src/types/SendOptions.ts
  - src/types/Worker.ts
  - src/utils/analytics.ts
  - priemskiyyy/pong:packages/adapters/postgres/README.md
  - priemskiyyy/pong:packages/adapters/opentelemetry/README.md
requires:
  - declare-notifications
---

# Sending, running and explaining

A call only writes a message down, in your transaction. A worker sends it later and writes down what became of it. So a message that did not arrive always has an answer in the database, and `explain` reads it.

## Rules

- Ask `explain` before you change any code. Do not guess from logs.
- To see a delivery next to the request that sent it, add `opentelemetry({ api })` of `@priemskiyyy/pong-opentelemetry` to `plugins`. Nothing else changes.
- Never tell a user that something arrived because the outcome is `submitted`. The provider took it, and that is all.
- Never send again on your own after `indeterminate`. It may have arrived. Ask a person first.
- Do not write a loop that tries again. Pong does that, and it knows when it must not.
- Run a worker somewhere. Without one, everything waits and nothing complains.

## Setup

The messages wait in your own database, so they commit with your data. `memory()` forgets everything at a restart, and is for development and tests.

```ts
// src/database.ts
import { Pool } from "pg";

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const report = (error: Error) => {
  console.error("A connection to Postgres broke", error);
};

// Without these two, a connection that breaks ends the process.
pool.on("error", report);
pool.on("connect", (client) => {
  client.on("error", report);
});
```

```ts
// src/pong.ts
import { analytics, entity, link, Pong } from "@priemskiyyy/pong";
import { postgres } from "@priemskiyyy/pong-postgres";
import { channels } from "src/channels";
import { pool } from "src/database";
import { db } from "src/db";
import { RoomId } from "src/ids";
import type { UserId } from "src/ids";
import type { z } from "zod";

export const store = postgres({ pool });

const room = entity({ id: RoomId, load: db.rooms });

const pong = new Pong({
  store,
  channels,
  people: {
    user: async (ids: z.infer<typeof UserId>[]) => {
      const users = await db.users(ids);

      return users.map(({ email, phone, ...user }) => ({
        ...user,
        addresses: { inbox: user.id, email, sms: phone },
      }));
    },
  },
  plugins: [
    analytics({
      track: (event) => {
        if (event.type === "threw") {
          console.error(event.notification.name, event.channel, event.error);
        }
      },
    }),
  ],
  mode: "live",
});

const invited = pong.notification({
  kind: "activity",
  to: "user",
  data: { room },
  access: "everyone",
  channels: { email: "now", sms: { unless: "email" } },
  content: ({ room }) => ({
    title: `You are invited to ${room.name}`,
    text: "Say yes or no",
    opens: link("https://acme.example/invitations"),
  }),
});

export const served = pong.serve({ rooms: { invited } });
export const { notify, worker } = served;
```

Run `await store.migrate()` before the first server starts, and after every update of `@priemskiyyy/pong-postgres`.

## Core Patterns

### Send inside the transaction

```ts
import { pool } from "src/database";
import type { RoomId, UserId } from "src/ids";
import { notify } from "src/pong";
import type { z } from "zod";

type Invitation = {
  to: { id: z.infer<typeof UserId> };
  room: { id: z.infer<typeof RoomId> };
};

export const invite = async ({ to, room }: Invitation) => {
  const client = await pool.connect();

  try {
    await client.query("begin");
    await client.query(
      "insert into invitation (person, room) values ($1, $2)",
      [to.id, room.id],
    );

    const queued = await notify.rooms.invited({ to, room }, { tx: client });

    await client.query("commit");

    return queued.status;
  } catch (error) {
    await client.query("rollback");

    throw error;
  } finally {
    client.release();
  }
};
```

| The answer    | Means                                                                    |
| ------------- | ------------------------------------------------------------------------ |
| `"queued"`    | it is written down, and it goes once you commit                          |
| `"moved"`     | the same one was still waiting, and now waits for the new time           |
| `"duplicate"` | the same data for the same person was sent before, so nothing is written |
| `"limited"`   | the `limit` of this notification is reached, so nothing is written       |

### Run a worker

In a process that stays:

```ts
import { worker } from "src/pong";

const running = await worker.start();

if (running.status === "failed") {
  throw running.error;
}

// Finishes what is on its way, and takes nothing new.
process.once("SIGTERM", async () => {
  await running.stop();
  process.exit();
});
```

Without such a process, call `await worker.run()` from a cron or after a request. It sends what is due and returns `next`, the moment when it is needed again. Any number of workers may run at the same time. One that dies loses nothing: another one takes over.

### Ask why it did not arrive

From a terminal, for one person and one notification. It asks the database that your `pong.config.ts` connects to, and `--json` prints it as data:

```sh
pnpm exec pong explain user:bob rooms.invited
```

The skill `preview-notifications` shows how to write `pong.config.ts`. An id that is an object is written as JSON: `'user:{"user":"bob","workspace":"acme"}'`.

In your code, `explain` takes the person and any part of the data, but at least one field, and answers with every message that matches and the history of each of its channels. The last entry is how it stands now.

<!-- snippet: check -->

```ts no-check
// src/why.ts
import type { Outcome } from "@priemskiyyy/pong";
import type { RoomId, UserId } from "src/ids";
import { notify } from "src/pong";
import { match } from "ts-pattern";
import type { z } from "zod";

const describe = (outcome: Outcome<"analytics">) =>
  match(outcome)
    .with(
      { status: "pending" },
      ({ until }) => `waits until ${until.toISOString()}`,
    )
    .with({ status: "submitted" }, () => "the provider has it")
    .with({ status: "delivered" }, () => "arrived")
    .with({ status: "dropped" }, ({ by }) => `stopped by ${by}`)
    .with({ status: "skipped" }, ({ reason }) => `not sent: ${reason}`)
    .with({ status: "failed" }, ({ reason }) => `did not work: ${reason}`)
    .with(
      { status: "indeterminate" },
      ({ reason }) => `nobody knows: ${reason}`,
    )
    .exhaustive();

export const why = async (
  to: { id: z.infer<typeof UserId> },
  room: { id: z.infer<typeof RoomId> },
) => {
  const messages = await notify.rooms.invited.explain({ to, room });

  return messages.map(({ channels: { email, sms } }) => ({
    email: email.map(({ outcome }) => describe(outcome)),
    sms: sms.map(({ outcome }) => describe(outcome)),
  }));
};
```

| The last outcome            | Where to look                                                                                                                                                                                                                                                                                                                       |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| no message at all           | the transaction was rolled back, the answer was `limited`, somebody called `forget`, or it is older than the history                                                                                                                                                                                                                |
| no outcome for a channel    | it was sent with `only`, and this channel was not named                                                                                                                                                                                                                                                                             |
| `pending`, `until` is later | `after`, `at`, a group, quiet hours, the channel in `unless`, a provider that is busy, or your own code threw and it is tried again in a minute                                                                                                                                                                                     |
| `pending`, `until` is over  | no worker runs, an old version of the app does, or the `rate` of the channel is used up                                                                                                                                                                                                                                             |
| `submitted`                 | the dashboard of the provider. Pong knows no more until a webhook calls `confirm`, or `check` of the channel has an answer. With several phones, one of them is enough. In `development()`, no provider was asked at all, and `id` is `null`                                                                                        |
| `dropped`, `access`         | `access` said no when it was due, and not when it was sent                                                                                                                                                                                                                                                                          |
| `dropped`, `relevant`       | `relevant` said that it is not true any more                                                                                                                                                                                                                                                                                        |
| `dropped`, `gone`           | the person or an entity could not be loaded any more                                                                                                                                                                                                                                                                                |
| `dropped`, `seen`           | they saw it before this channel had its turn, on any channel that was still waiting                                                                                                                                                                                                                                                 |
| `dropped`, `cancelled`      | your app called `cancel`                                                                                                                                                                                                                                                                                                            |
| `dropped`, a plugin         | `preferences`: they switched it off, or complained about an earlier one. `consent`: they never said yes to news. `limits`: they already got enough. This is normal                                                                                                                                                                  |
| `dropped`, `expired`        | it was due and could not go before `expires`: a long night, a provider that stayed busy, no worker, or a plugin that threw each time                                                                                                                                                                                                |
| `skipped`, `no-address`     | `people` returned no address for this channel                                                                                                                                                                                                                                                                                       |
| `skipped`, `not-needed`     | the channel in `unless` sent it, may have sent it, or was stopped by a plugin such as `limits`                                                                                                                                                                                                                                      |
| `skipped`, `not-live`       | `mode: { only }` does not name this person                                                                                                                                                                                                                                                                                          |
| `failed`, `refused`         | the provider said no: look there                                                                                                                                                                                                                                                                                                    |
| `failed`, `unwanted`        | it did not arrive, because they had told the provider that they want no more of it, such as with STOP to an SMS. From then on, this notification does not try this channel for them, until they switch it on, which needs `preferences()`. Without `preferences()`, the next one says `unwanted` as well, and no provider was asked |
| `failed`, `address-gone`    | the address is dead, and with several of them, all are. `gone` in `people` heard of each. Ask the person for a new one                                                                                                                                                                                                              |
| `failed`, `complained`      | it arrived, and they marked it as spam. The next one goes as after `unwanted`                                                                                                                                                                                                                                                       |
| `failed`, `threw`           | your own `load`, `access`, `relevant` or `content` threw four times, or took longer than 30 seconds. The `threw` event has the error                                                                                                                                                                                                |
| `failed`, `outdated`        | after a deploy: the data does not fit the schema of today, the notification or the channel is gone, or it was renamed without `renamed`                                                                                                                                                                                             |
| `indeterminate`             | the provider did not answer, `send` threw or answered something that is no answer, or the worker died in the middle. The `threw` event has the error, such as a wrong API key                                                                                                                                                       |

### Send again

The same call answers `duplicate`, and that is the point. To send what did not work once more, name the channel. A channel that already did its work is not used again:

```ts
import type { RoomId, UserId } from "src/ids";
import { notify } from "src/pong";
import type { z } from "zod";

/** Somebody looked at "nobody knows" and pressed the button. */
export const sendAgain = (
  to: { id: z.infer<typeof UserId> },
  room: { id: z.infer<typeof RoomId> },
) => notify.rooms.invited({ to, room }, { tx: "none", only: ["email"] });
```

### Test the answer

```ts
import { createTestPong } from "@priemskiyyy/pong/testing";
import { Email, Phone, RoomId, UserId } from "src/ids";
import { served } from "src/pong";
import { expect, test } from "vitest";

const id = UserId.parse("bob");

const bob = {
  id,
  name: "Bob",
  locale: "en",
  zone: "Europe/Berlin",
  addresses: {
    inbox: id,
    email: Email.parse("bob@acme.example"),
    sms: Phone.parse("+491700000"),
  },
};

const room = { id: RoomId.parse("design") };

test("the email is refused, so the text message goes", async () => {
  const { notify, advance, next } = createTestPong(served, {
    now: new Date("2026-03-02T11:00:00Z"),
    people: { user: [bob] },
  });

  next.email("refused");
  await notify.rooms.invited({ to: bob, room }, { tx: "none" });
  await advance("1m");

  const [explained] = await notify.rooms.invited.explain({ to: bob, room });

  expect(explained?.channels.email.at(-1)?.outcome).toEqual({
    status: "failed",
    reason: "refused",
  });
  expect(explained?.channels.sms.at(-1)?.outcome).toMatchObject({
    status: "submitted",
  });
});

test("nobody knows if the email arrived, so the text message does not go, and only a person sends it again", async () => {
  const { notify, advance, next, outbox } = createTestPong(served, {
    now: new Date("2026-03-02T11:00:00Z"),
    people: { user: [bob] },
  });

  next.email("timeout");
  await notify.rooms.invited({ to: bob, room }, { tx: "none" });
  await advance("1h");

  const [explained] = await notify.rooms.invited.explain({ to: bob, room });

  expect(explained?.channels.email.at(-1)?.outcome).toMatchObject({
    status: "indeterminate",
  });
  expect(outbox.sms).toEqual([]);

  const again = await notify.rooms.invited({ to: bob, room }, { tx: "none" });

  expect(again.status).toBe("duplicate");

  const asked = await notify.rooms.invited(
    { to: bob, room },
    { tx: "none", only: ["email"] },
  );

  expect(asked.status).toBe("queued");
});
```

## Common Mistakes

### CRITICAL Sending again because nobody knows

Wrong: a job that looks for `indeterminate` and calls `notify` with `only`, or with a new id in the data.

The provider may have taken it, and only the answer got lost. Then the person gets it twice, and a code or a payment twice is worse than once too late. Correct: show it to a person, and let them press the button. If your provider knows idempotency keys, say so with `idempotent` in the channel. Then Pong asks again with the same key, and most of these cases disappear.

Source: src/types/ChannelOptions.ts

### CRITICAL No worker runs

Wrong: a serverless app that only calls `notify`.

Everything is `pending`, `until` is over, and there is no error. Correct: `worker.start()` in a process that stays, or `worker.run()` from a cron.

Source: src/types/Worker.ts

### HIGH Taking `submitted` for arrived

Wrong: `if (outcome.status === "submitted") return "Delivered"`.

A provider takes a push for a phone that is off, and an email to a mailbox that is full. Correct: say "sent". Only a channel with `confirms` ever becomes `delivered`: with `"webhook"` if your route calls `pong.confirm`, and with `{ after, check }` if the provider knows it. Expo never does.

Source: src/types/Outcome.ts

### HIGH The pool instead of the transaction

Wrong:

<!-- snippet: check -->

```ts no-check expect-error=TS2322
import { pool } from "src/database";
import type { RoomId, UserId } from "src/ids";
import { notify } from "src/pong";
import type { z } from "zod";

export const invite = (
  to: { id: z.infer<typeof UserId> },
  room: { id: z.infer<typeof RoomId> },
) => notify.rooms.invited({ to, room }, { tx: pool });
```

Correct: the client on which you said `begin`. A pool runs every statement on any connection, so the message would go out although your transaction was rolled back.

Source: packages/adapters/postgres/README.md

## Version

Targets `@priemskiyyy/pong` 0.1.0.
