---
name: write-channel
description: "Use when connecting a provider to `@priemskiyyy/pong`: choosing a ready channel for email, push, SMS or Slack, writing one with `channel()` for an SDK or an HTTP API, deciding what an error of the provider means, reaching several phones of one person, deleting dead tokens with `gone`, hearing later what arrived with a webhook or by asking, sending many in one request, and checking all of it with `testChannel`. Not for describing a notification, and not for testing what an app sends."
metadata:
  purpose: "Teach how to hand a message to a provider and tell the truth about what came back, so that nobody gets it twice, nothing is lost without a word, and a dead address is deleted."
  type: core
  library: "@priemskiyyy/pong"
  library_version: "0.2.0"
sources:
  - src/types/ChannelOptions.ts
  - src/types/Answer.ts
  - src/types/Outgoing.ts
  - src/types/Confirms.ts
  - src/types/DeadAddress.ts
  - src/testing/testChannel.ts
  - src/testing/channel/ChannelHarness.ts
  - priemskiyyy/pong:packages/adapters/resend/README.md
  - priemskiyyy/pong:packages/adapters/expo/README.md
  - priemskiyyy/pong:packages/adapters/chime/README.md
  - priemskiyyy/pong:packages/adapters/slack/README.md
  - priemskiyyy/pong:packages/adapters/twilio/README.md
requires:
  - declare-notifications
---

# Connecting a provider

Look for a ready one first:

| For                         | Package                     | What it does                                                    |
| --------------------------- | --------------------------- | --------------------------------------------------------------- |
| emails                      | `@priemskiyyy/pong-resend`  | React Email, batches, and a webhook that says what arrived      |
| pushes                      | `@priemskiyyy/pong-expo`    | every phone of a person, batches, and which tokens are dead     |
| pushes to an app with Chime | `@priemskiyyy/pong-chime`   | the same, and a tap opens the right page of the app             |
| SMS                         | `@priemskiyyy/pong-twilio`  | also with a code in it, and a webhook that says what arrived    |
| messages in Slack           | `@priemskiyyy/pong-slack`   | one message in one channel, never twice                         |
| others                      | `channel()`, as shown below | what you write down. `testChannel` tells you if it is the truth |

## Rules

- `send` answers what the provider said, and nothing else. If nobody knows whether it arrived, throw. There is no answer for that, on purpose.
- Never try again inside `send`, and switch the retries of an SDK off. Pong does that, and it knows when a second time is safe.
- Hand on `key` and `signal`. Write `idempotent` only if the documentation of the provider says how long it remembers a key.
- Hand on `expires` if the provider can use it, or a phone that was off rings tomorrow for a call of today.
- An error that you throw ends up in a log. Leave addresses, tokens and texts out of it.
- Check the channel with `testChannel`, against a small server that the real client talks to.

## Setup

```ts
// src/texter.ts
import { channel } from "@priemskiyyy/pong";
import type { Answer } from "@priemskiyyy/pong";
import { z } from "zod";

const Taken = z.object({ id: z.string() });

/** The one place that says what the provider means. */
const toAnswer = async (response: Response): Promise<Answer<"webhook">> => {
  const { status } = response;

  // Too fast. It waits.
  if (status === 429) {
    return { status: "busy" };
  }

  // About the account, and not about this message. It waits, and somebody has to hear why.
  if (status === 401 || status === 403) {
    return {
      status: "busy",
      because: new Error(`Texter refuses the key with ${status}`),
    };
  }

  if (status === 410) {
    return { status: "rejected", reason: "address-gone" };
  }

  // It may be out. Nobody knows.
  if (status === 408 || status === 409 || status >= 500) {
    throw new Error(`Texter answered ${status}`);
  }

  if (!response.ok) {
    return { status: "rejected", reason: "refused" };
  }

  const { id } = Taken.parse(await response.json());

  return { status: "submitted", id };
};

/** Text messages with an imaginary provider. It remembers a key for a day. */
export const texter = ({ url, token }: { url: string; token: () => string }) =>
  channel({
    address: z.string(),
    content: ({ title, link }) => ({ text: `${title} ${link}` }),
    secrets: "allowed",
    idempotent: "1d",
    confirms: "webhook",
    send: async ({ key, address, content, signal }) =>
      toAnswer(
        await fetch(`${url}/messages`, {
          method: "POST",
          headers: {
            authorization: `Bearer ${token()}`,
            "content-type": "application/json",
            "idempotency-key": key,
          },
          body: JSON.stringify({ to: address, text: content.text }),
          signal,
        }),
      ),
  });
```

`token` is a function, so that a computer without a key can still start the app.

## Core Patterns

### Choose the right answer

| What happened                                                                                                 | In `send`                                        | What Pong does                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the provider took it                                                                                          | `{ status: "submitted", id }`                    | done. A webhook names the `id` later                                                                                                                                        |
| never for this message: a wrong number, a bad text                                                            | `{ status: "rejected", reason: "refused" }`      | `failed`, and a channel with `unless` goes in its place                                                                                                                     |
| the address does not exist any more                                                                           | `{ status: "rejected", reason: "address-gone" }` | the same, and `gone` of this person hears of the address                                                                                                                    |
| they wanted no more of it before, so the provider sends them nothing                                          | `{ status: "rejected", reason: "unwanted" }`     | `failed`, and a channel with `unless` goes in its place. This notification does not try this channel again, unless it is `urgent` or they switch it on with `preferences()` |
| not now: too fast                                                                                             | `{ status: "busy", after }`                      | waits and tries again until `expires`. `after` is optional                                                                                                                  |
| not until somebody repairs it: a wrong key, no money, a sender that is refused, or a proxy in between says no | `{ status: "busy", because: new Error(...) }`    | the same, and the `threw` event tells the reason                                                                                                                            |
| no answer, a broken connection, 5xx, an unclear answer                                                        | throw                                            | with `idempotent`: the same request again. Without it: `indeterminate`, never again                                                                                         |

If you are not sure between "refused" and throwing, throw. "Refused" sends the text message as well.

"Unwanted" is only for what a person did, such as "STOP" as the answer to an SMS. A list of addresses that bounced is `address-gone` or `refused`. A webhook has both words: `confirm` with `unwanted` means that this message did not arrive because of that, and with `complained` that it arrived, and then they complained.

With `confirms`, the types refuse a `submitted` without its `id`, also in a batch. A helper of your own answers `Promise<Answer<"webhook">>` then, and without `confirms` just `Promise<Answer>`. The `id` never holds the address, because every plugin hears it.

### Check it with `testChannel`

It sends through the real engine, and your server decides what goes wrong. Let the server be as strict as the provider: without a key, everything arrives each time.

```ts
// src/texter.test.ts
import { createServer } from "node:http";
import { json } from "node:stream/consumers";
import type { Trouble } from "@priemskiyyy/pong";
import { testChannel } from "@priemskiyyy/pong/testing";
import type { ChannelHarness } from "@priemskiyyy/pong/testing";
import { texter } from "src/texter";
import { test } from "vitest";
import { z } from "zod";

type Mood = "works" | Trouble;

const Message = z.object({ to: z.string(), text: z.string() });

const REFUSALS = new Map<Mood, number>([
  ["refused", 422],
  ["address-gone", 410],
  ["busy", 429],
]);

const startServer = async () => {
  const taken: { id: string; address: string; text: string }[] = [];
  const known = new Map<string, string>();
  const moods = new Map<string | undefined, Mood>();
  let requests = 0;

  const server = createServer(async (request, response) => {
    requests += 1;

    const { to, text } = Message.parse(await json(request));
    const mood = moods.get(to) ?? moods.get(undefined) ?? "works";
    const refusal = REFUSALS.get(mood);
    const key = request.headers["idempotency-key"];

    if (mood === "timeout") {
      request.socket.destroy();

      return;
    }

    if (refusal !== undefined) {
      response.writeHead(refusal).end();

      return;
    }

    const id = known.get(`${key}`) ?? `text-${taken.length + 1}`;

    if (key === undefined || !known.has(`${key}`)) {
      taken.push({ id, address: to, text });
      known.set(`${key}`, id);
    }

    if (mood === "crash-after-submit") {
      request.socket.destroy();

      return;
    }

    response.end(JSON.stringify({ id }));
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const { port } = z.object({ port: z.number() }).parse(server.address());

  return {
    url: `http://127.0.0.1:${port}`,
    behave: (how: Mood, address?: string) => {
      moods.set(address, how);
    },
    listTaken: () => taken,
    countRequests: () => requests,
    close: async () => {
      server.closeAllConnections();
      server.close();
    },
  };
};

const create = async (): Promise<ChannelHarness<string>> => {
  const { url, close, ...provider } = await startServer();

  return {
    channel: texter({ url, token: () => "secret" }),
    addresses: ["+491", "+492", "+493"],
    provider,
    dispose: close,
  };
};

testChannel({ test, create });
```

`never: ["address-gone"]` leaves out what a provider does not say when it is asked to send something. `never: ["refused", "delivered"]` is also about what it says later. Do not use it to silence a test: that a provider is busy, breaks or loses its answer happens with all of them.

A server that you wrote says only what you believe. Before you call the channel ready, send one real message, one to an address that does not exist, and one from a sender that is not set up. The last one is not the fault of the message, so it has to wait.

### Hear later what arrived

With `confirms: "webhook"`, `new Pong(...)` returns `confirm.<channel>`. Check the signature first, or anybody can switch somebody's emails off:

```ts
// src/webhook.ts
import type { Confirmation } from "@priemskiyyy/pong";
import { z } from "zod";

const HOUR = 3_600_000;

const Said = z.object({
  id: z.string(),
  type: z.enum(["arrived", "bounced", "refused", "spam"]),
  sent: z.coerce.date(),
});

const MEANS = {
  arrived: { status: "delivered" },
  bounced: { status: "address-gone" },
  refused: { status: "refused" },
  spam: { status: "complained" },
} satisfies { [Type in z.infer<typeof Said>["type"]]: Confirmation };

export const createWebhook =
  ({
    confirm,
    isSigned,
  }: {
    confirm: (
      message: { id: string },
      confirmation: Confirmation,
    ) => Promise<{ status: "recorded" } | { status: "unknown-message" }>;
    isSigned: (request: Request) => Promise<boolean>;
  }) =>
  async (request: Request) => {
    if (!(await isSigned(request.clone()))) {
      return new Response(null, { status: 401 });
    }

    const { id, type, sent } = Said.parse(await request.json());
    const { status } = await confirm({ id }, MEANS[type]);
    const isNew = Date.now() - sent.getTime() < HOUR;

    // Faster than the answer to our own request. It has to come again.
    if (status === "unknown-message" && isNew) {
      return new Response(null, { status: 503 });
    }

    return new Response(null, { status: 204 });
  };
```

Without the 503, a bounce that is faster than the provider's own answer is lost. Without the hour, the provider comes for ever about messages that somebody else sent through the same account. If the provider has no webhook, ask it. Pong calls `check` with up to 100 people's messages at once, and again later for those that are missing in the answer, for a day:

```ts
import { channel } from "@priemskiyyy/pong";
import type { Confirmation } from "@priemskiyyy/pong";
import { z } from "zod";

type Client = {
  send: (to: string, text: string) => Promise<{ id: string }>;
  ask: (ids: string[]) => Promise<Map<string, "arrived" | "dead">>;
};

export const createPager = (client: Client) =>
  channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: async ({ address, content }) => ({
      status: "submitted",
      ...(await client.send(address, content.title)),
    }),
    confirms: {
      after: "15m",
      check: async (messages) => {
        const answers = await client.ask(messages.map(({ id }) => id));

        return [...answers].map(
          ([id, said]): { id: string; confirmation: Confirmation } => ({
            id,
            confirmation: {
              status: said === "dead" ? "address-gone" : "delivered",
            },
          }),
        );
      },
    },
  });
```

`delivered` means that the provider knows that it arrived. If it only handed it on and will never know more, answer `confirmation: null`: the message stays `submitted`, and nobody asks again. Leave a message out only if there may be an answer later.

### Reach every phone, and delete the dead ones

`people` may return a list of addresses. Each of them gets a request of its own. The message is `submitted` if the provider took one of them, and `failed` only if it failed on all of them. `gone` hears of every dead one. Write its type down as here, because TypeScript cannot find it out inside `users.map(...)`:

```ts
import { memory, Pong } from "@priemskiyyy/pong";
import type { DeadAddress } from "@priemskiyyy/pong";
import { expo } from "@priemskiyyy/pong-expo";
import { Expo } from "expo-server-sdk";
import { db } from "src/db";
import type { UserId } from "src/ids";
import type { z } from "zod";

const channels = { push: expo({ client: () => new Expo() }) };

export const pong = new Pong({
  store: memory(),
  channels,
  people: {
    user: async (ids: z.infer<typeof UserId>[]) => {
      const users = await db.users(ids);
      const devices = await db.devices(ids);

      return users.map((user) => ({
        ...user,
        addresses: { push: devices.get(user.id) },
        gone: async ({ address }: DeadAddress<typeof channels>) => {
          await db.deleteDevice(address);
        },
      }));
    },
  },
  plugins: [],
  mode: "live",
});
```

### Open a page of the app instead of a link

A channel gets the link of the page in `content`. If the app needs the page itself, write `opens: "page"`. `send` gets `page` then, as `{ type, data }`:

```ts
import { channel } from "@priemskiyyy/pong";
import { z } from "zod";

export const watch = channel({
  opens: "page",
  address: z.string(),
  content: ({ title }) => ({ title }),
  send: async ({ key, address, content, page, signal }) => {
    const response = await fetch(`https://push.example/${address}`, {
      method: "POST",
      headers: { "idempotency-key": key },
      body: JSON.stringify({ title: content.title, page }),
      signal,
    });

    if (response.status === 400) {
      return { status: "rejected", reason: "refused" };
    }

    if (!response.ok) {
      throw new Error(`The push service answers ${response.status}`);
    }

    return { status: "submitted" };
  },
});
```

`data` holds only the fields that the schema of the page takes, so nothing else of an entity reaches the phone. For that, the schema has to drop what it does not know, and it has to answer without async checks. `z.object()` and `v.object()` do. ArkType hands everything on, so write `type({ "+": "delete", id: "string" })`. Pong refuses a page with another schema before it sends. A notification with a plain `link()` does not compile for such a channel. For pushes through Expo with data of your own, take `sendWithExpo()` of `@priemskiyyy/pong-expo`.

### Send many in one request

`send` of `batch: { max, send }` gets `{ key, messages, signal }`, and answers once for each message, in the same order. Pong fills a batch with what is due now, and never waits for more. What is urgent, or alone, goes through `send`, so a channel needs both. If nobody knows, throw. If nobody knows only about some of them, answer with an `Error` in their place, so that the clear answers of the others count. With `idempotent`, exactly the same batch comes again with the same key.

If the provider takes some messages only alone, say which ones fit, and do not split the batch yourself. Whatever does not fit goes through `send`, with a time and a doubt of its own:

```ts
import { channel } from "@priemskiyyy/pong";
import type { Answer } from "@priemskiyyy/pong";
import { z } from "zod";

declare const client: {
  send: (letter: unknown) => Promise<Answer>;
  sendAll: (letters: unknown[]) => Promise<Answer[]>;
};

export const letters = channel({
  address: z.email(),
  content: ({ title }): { title: string; files?: string[] } => ({ title }),
  send: async ({ address, content }) => client.send({ address, content }),
  batch: {
    max: 100,
    fits: ({ content }) => content.files === undefined,
    send: async ({ messages }) => client.sendAll(messages),
  },
});
```

One bad address must not cost the others their message, so use the option of the provider that lets the good ones through. If it has none and refuses the whole request, nothing was taken:

- Without `idempotent`, send each of them alone then, in the same call. If one of those requests breaks, that one is an `Error`.
- With `idempotent`, leave `batch` out. The batch could come again and be taken this time, after each of them went alone.

## Common Mistakes

### CRITICAL Calling it refused because it threw

Wrong:

```ts
import type { Answer } from "@priemskiyyy/pong";

export const send = async (post: () => Promise<Answer>): Promise<Answer> => {
  try {
    return await post();
  } catch {
    return { status: "rejected", reason: "refused" };
  }
};
```

The connection can break after the provider took it. Then somebody gets the push and also the text message that was only meant for when the push fails. Correct: no `try` at all. Pong catches it, reports it with the `threw` event, and says `indeterminate`.

Source: src/types/Answer.ts

### CRITICAL `idempotent` without a provider that remembers

Wrong: `idempotent: "1d"` because it sounds safe.

It allows Pong to send the same request a second time. If the provider does not know the key, or `send` does not hand it on, everything that is in doubt arrives twice. Correct: leave it out, unless the documentation of the provider names a header for it and says how long it lasts.

Source: src/types/ChannelOptions.ts

### CRITICAL An SDK that returns its error

Wrong: `await client.send(...); return { status: "submitted" };`, with an SDK that answers `{ data, error }` and never throws.

Every email that was refused is called sent. Correct: look at `error` first, and decide by its status, as `toAnswer` does.

Source: priemskiyyy/pong:packages/adapters/resend/README.md

### HIGH More in the address than what identifies it

Wrong: `addresses: { push: { token, lastSeen } }`.

`gone` finds a dead address by comparing all of it. If `lastSeen` changed since then, nobody hears that the token is dead. Correct: `{ token }`.

Source: src/types/DeadAddress.ts

### HIGH Testing against a mock of `send`

Wrong: a test that replaces the client with `async () => ({ id: "1" })`.

It cannot break a connection, and it does not remember a key, so the mistakes above stay green. Correct: `testChannel` with a server.

Source: src/testing/channel/ChannelHarness.ts

## Version

Targets `@priemskiyyy/pong` 0.2.0.
