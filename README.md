# Pong

**Notifications for a TypeScript server: describe one once, and Pong sends it by push, email, SMS, Slack or inbox, and explains what came of it.**

> Not ready for production. The core works and is tested, in memory and on Postgres 14 to 18. It can send with Resend, Expo, Twilio and Slack, and only Resend and Expo were tried with the real service: one email reached a real mailbox, and Expo knew that a token was dead. No push has reached a real phone yet. [The changelog](CHANGELOG.md) says what exists.

[An email on a local page in five minutes](packages/core/README.md#an-email-in-five-minutes), without a key, an account or a database.

<!-- #region look -->

A notification says who may see it, where it goes, and what it says:

```ts
// src/chat.notifications.ts
import { db } from "src/db";
import { app, message, notification, room } from "src/pong";

export const newMessage = notification({
  kind: "activity",
  to: "user",
  data: { message, room },
  access: ({ to, message }) => db.canRead(to, message),
  channels: {
    inbox: "now",
    email: { after: "1h", unless: "seen" },
  },
  group: { by: ({ room }) => room, within: "2m" },
  content: ({ message, room, count }) => ({
    title: `${message.author.name} in ${room.name}`,
    text: count === 1 ? message.text : `${count} new messages`,
    opens: app.room(room),
  }),
});
```

Sending joins your transaction. Rolled back means never sent:

```ts
import { db } from "src/db";
import type { MessageId, RoomId, UserId } from "src/ids";
import { notify } from "src/server";
import type { z } from "zod";

export const post = (
  to: { id: z.infer<typeof UserId> },
  message: { id: z.infer<typeof MessageId> },
  room: { id: z.infer<typeof RoomId> },
) =>
  db.transaction(async (tx) => {
    await notify.chat.newMessage({ to, message, room }, { tx });
  });
```

And later, one question answers why it arrived, or why it did not:

```ts
import type { RoomId, UserId } from "src/ids";
import { notify } from "src/server";
import type { z } from "zod";

export const why = async (
  to: { id: z.infer<typeof UserId> },
  room: { id: z.infer<typeof RoomId> },
) => {
  const [explained] = await notify.chat.newMessage.explain({ to, room });

  // { status: "dropped", by: "access" }, { status: "delivered", id: "..." }, ...
  return explained?.channels.email.at(-1)?.outcome;
};
```

<!-- #endregion look -->

## What it is built to take care of

<!-- #region care -->

- **Nothing twice, nothing lost.** A message waits in your database, in your transaction. If nobody knows whether a provider got it, Pong does not guess: it says `indeterminate`.
- **Never to the wrong person.** Of a person and of an `entity`, only the id waits. Right before every channel, Pong reads the people and the data again and asks `access` again.
- **What people chose.** Switches, quiet hours in their own time zone, limits, and news only for those who said yes.
- **Mistakes do not compile.** A secret on a lock screen, a channel without an address, a code that waits an hour: each is a type error that says what to do. [All of them, with their messages](https://github.com/priemskiyyy/pong/blob/main/packages/core/contracts.messages.txt).

<!-- #endregion care -->

## Set it up

One file for the whole app:

```ts
// src/pong.ts
import {
  entity,
  memory,
  pages,
  Pong,
  preferences,
  quietHours,
} from "@priemskiyyy/pong";
import { development } from "@priemskiyyy/pong/development";
import { channels } from "src/channels";
import { db } from "src/db";
import { MessageId, RoomId } from "src/ids";
import type { UserId } from "src/ids";
import { z } from "zod";

export const app = pages(
  { room: { schema: z.object({ id: RoomId }) } },
  { room: ({ id }) => `/rooms/${id}` },
);
export const message = entity({ id: MessageId, load: db.messages });
export const room = entity({ id: RoomId, load: db.rooms });

const pong = new Pong({
  store: memory(),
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
  plugins: [quietHours({ from: "22:00", until: "08:00" }), preferences()],
  mode: process.env.NODE_ENV === "production" ? "live" : development(),
});

export const { notification, serve } = pong;
```

`memory()` is for a first try and for tests. It forgets everything with the process, and it cannot join a transaction of your database: outside of a test, send with `{ tx: "none" }`. [`postgres()`](packages/adapters/postgres) keeps everything in your own database and joins its transactions.

```ts
// src/server.ts
import * as chat from "src/chat.notifications";
import { serve } from "src/pong";

export const served = serve({ chat });
export const { notify, worker, person } = served;
```

## See it before anybody else does

With `development()`, everything runs for real, and nothing leaves your computer. `http://localhost:4400` shows what would have been sent, what waits, and why something was stopped. You can skip an hour, or let a provider fail. `/outbox.json` is the same for a coding agent.

Write an example for each notification, and three things come from it:

```ts
// src/examples.ts
import type { ExamplesOf } from "@priemskiyyy/pong";
import { MessageId, RoomId } from "src/ids";
import type { served } from "src/server";

const room = { id: RoomId.parse("design"), name: "Design" };

const message = {
  id: MessageId.parse("m1"),
  text: "The logo is ready",
  author: { name: "Ann" },
};

/** A notification without an example does not compile. */
export const examples = {
  chat: {
    newMessage: [{ data: { message, room }, loaded: { message, room } }],
  },
} satisfies ExamplesOf<typeof served>;
```

- **`pong preview`** is a page with every notification, on every channel and in every language. "What if" says when it would go: to Bob, at eleven at night, with push switched off.
- **`testNotifications`** renders all of them in your tests, and fails if one says "undefined".
- **`pong check`** compares them with `pong.lock.json`. What waits is stored under a name and with its data, so another name or a new field can lose it. In CI, you hear that before the deploy.

## Test it

A world with your people, a clock you hold and an outbox. Your own `access` and `content` run for real, and every channel is replaced by an outbox:

```ts
import { createTestPong } from "@priemskiyyy/pong/testing";
import { Email, MessageId, RoomId, UserId } from "src/ids";
import { served } from "src/server";
import { expect, test } from "vitest";

const id = UserId.parse("bob");

const bob = {
  id,
  name: "Bob",
  locale: "en",
  zone: "Europe/Berlin",
  addresses: { inbox: id, email: Email.parse("bob@acme.example"), sms: null },
};

const about = {
  to: bob,
  message: { id: MessageId.parse("m1") },
  room: { id: RoomId.parse("design") },
};

test("no email for what was read in the app", async () => {
  const { notify, advance, outbox } = createTestPong(served, {
    now: new Date("2026-03-02T11:00:00Z"),
    people: { user: [bob] },
  });

  await notify.chat.newMessage(about, { tx: "none" });
  await notify.chat.newMessage.seen({ to: bob, room: about.room });
  await advance("2h");

  expect(outbox.email).toEqual([]);
});
```

## How it is checked

Every [law](docs/project/how-it-works.md#the-laws-and-the-tests-that-guard-them) has a test. Two tools look for what nobody thought of: [TanStack Oracles](https://github.com/TanStack/oracles) plays generated histories against a second, simple model of the rules, and [tear](https://github.com/anomalyco/tear) runs servers, workers and a provider against each other and lets them die in between. A third one kills real servers on a real Postgres while they send, and compares what was committed with what arrived. And a script breaks every law on purpose, to see that something notices.

## Packages

| Package                                                              | What it is                                                                            |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| [`@priemskiyyy/pong`](packages/core)                                 | The core. It depends on nothing.                                                      |
| [`@priemskiyyy/pong-postgres`](packages/adapters/postgres)           | The store for Postgres, with `pg`, postgres.js, Drizzle or the `SqlClient` of Effect. |
| [`@priemskiyyy/pong-resend`](packages/adapters/resend)               | Emails with Resend and React Email, and a webhook that says what arrived.             |
| [`@priemskiyyy/pong-expo`](packages/adapters/expo)                   | Pushes with Expo to every phone of a person, and which tokens are dead.               |
| [`@priemskiyyy/pong-chime`](packages/adapters/chime)                 | The same pushes for an app with Chime: a tap opens the right page.                    |
| [`@priemskiyyy/pong-slack`](packages/adapters/slack)                 | Messages in a channel of Slack, never twice.                                          |
| [`@priemskiyyy/pong-twilio`](packages/adapters/twilio)               | SMS with Twilio, also with a code in it, and a webhook that says what arrived.        |
| [`@priemskiyyy/pong-opentelemetry`](packages/adapters/opentelemetry) | A delivery is a span in the trace of the request that sent it.                        |
| [`@priemskiyyy/pong-react`](packages/react)                          | Hooks for the inbox and the settings, on the web and in React Native.                 |

An app with Effect 4 imports `@priemskiyyy/pong/effect`: the same words, with services and layers.

## Working with an agent

The packages ship eight skills for [TanStack Intent](https://tanstack.com/intent) and an `llms.txt`, so a coding agent reads how Pong wants to be used from the versions you installed. Their examples are compiled on every change, like the ones on this page.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) says how the repository works.
