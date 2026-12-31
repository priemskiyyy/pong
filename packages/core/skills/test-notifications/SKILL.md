---
name: test-notifications
description: "Use when testing what an app sends with `@priemskiyyy/pong`: that a message arrives, waits for the morning, is grouped, is not sent once it was read, is rolled back, or survives a provider that refuses, is busy or does not answer. Uses `createTestPong`, a clock that you hold and an outbox. Not for testing a channel against a real provider, and not for testing a store."
metadata:
  purpose: "Teach how to test the way of a message from the call to the provider in milliseconds, without a network, a database or a sleeping test, so that a test fails when somebody would get a message twice, too late, or although they must not see it."
  type: core
  library: "@priemskiyyy/pong"
  library_version: "0.2.1"
sources:
  - src/types/TestPong.ts
  - src/types/Trouble.ts
  - src/types/Outcome.ts
  - src/testing/createTestPong.ts
requires:
  - declare-notifications
---

# Testing notifications

`createTestPong` runs the app that you serve, with people that you make up and a clock that you hold. Your `access`, `relevant`, `content` and `load` run for real, and so does everything that Pong does. Three things are replaced: the store by an empty one, `people` by those of the test, and every channel by an outbox, so its `send` is not tested here. What your `load` and `access` call is called for real.

## Rules

- Test through the world, and never with a mock of `notify`. A mock is happy with a message that nobody is allowed to see.
- Move the clock with `advance`, and never wait with a timer. Nothing leaves before that, also not what goes `"now"`: `advance("0m")` sends it. The `now` that `access`, `relevant` and `content` get is this clock, and `Date.now()` is not.
- Look at `outbox` for what was sent, and at `explain` for why something was not.
- Test what must **not** arrive as well: read, deleted, not allowed, switched off.

## Setup

`load` and `access` are your code, so `src/db` must answer in the test: from a test database, or from a mock of that module.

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

export const pong = new Pong({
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
  mode: "live",
});

export const { notification } = pong;
```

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
    sms: "now",
    email: { after: "1h", unless: "seen" },
  },
  content: ({ message, room }) => ({
    title: `${message.author.name} in ${room.name}`,
    text: message.text,
    opens: app.room(room),
  }),
});
```

Export what `serve()` returns, because the test needs it:

```ts
// src/server.ts
import * as chat from "src/chat.notifications";
import { pong } from "src/pong";

export const served = pong.serve({ chat });
export const { notify, worker, person } = served;
```

One function that starts a world, and one person who has everything:

```ts
// src/startWorld.ts
import { createTestPong } from "@priemskiyyy/pong/testing";
import { Email, MessageId, Phone, RoomId, UserId } from "src/ids";
import { served } from "src/server";

const id = UserId.parse("bob");

export const bob = {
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

export const message = { id: MessageId.parse("m1") };
export const room = { id: RoomId.parse("design") };

/** Noon in Berlin, unless a test says something else. */
export const startWorld = (now = new Date("2026-03-02T11:00:00Z")) =>
  createTestPong(served, { now, people: { user: [bob] } });
```

`people` has a list for every kind of person that the tests send to. If a kind is missing, `advance()` throws. An empty list means that they have all left.

## Core Patterns

### What arrives, and what must not

```ts
// src/chat.test.ts
import { bob, message, room, startWorld } from "src/startWorld";
import { expect, test } from "vitest";

test("an email after an hour", async () => {
  const { notify, advance, outbox } = startWorld();

  await notify.chat.newMessage({ to: bob, message, room }, { tx: "none" });
  await advance("59m");
  expect(outbox.email).toEqual([]);

  await advance("1m");
  expect(outbox.email).toMatchObject([
    { address: "bob@acme.example", content: { subject: "Ann in Design" } },
  ]);
});

test("no email for what was read in the app", async () => {
  const { notify, advance, outbox } = startWorld();

  await notify.chat.newMessage({ to: bob, message, room }, { tx: "none" });
  await notify.chat.newMessage.seen({ to: bob, room });
  await advance("2h");

  expect(outbox.email).toEqual([]);
});
```

### Night, a rolled back transaction, and a switch

`now` is in UTC, and quiet hours are those of the person, in their `zone`: 11:00 UTC is six in the morning in New York. What is `silent`, such as an inbox, does not wait for the morning.

```ts
import { bob, message, room, startWorld } from "src/startWorld";
import { expect, test } from "vitest";

test("at night the text message waits for the morning", async () => {
  // Eleven at night in Berlin.
  const { notify, advance, outbox } = startWorld(
    new Date("2026-03-02T22:00:00Z"),
  );

  await notify.chat.newMessage({ to: bob, message, room }, { tx: "none" });
  await advance("8h");
  expect(outbox.sms).toEqual([]);

  await advance("1h");
  expect(outbox.sms).toHaveLength(1);
});

test("rolled back means never sent", async () => {
  const { notify, transaction, advance, outbox } = startWorld();

  await expect(
    transaction(async (tx) => {
      await notify.chat.newMessage({ to: bob, message, room }, { tx });

      throw new Error("The payment failed");
    }),
  ).rejects.toThrow("The payment failed");
  await advance("2h");

  expect(outbox.sms).toEqual([]);
});

test("switched off means not sent", async () => {
  const { notify, person, advance, outbox } = startWorld();

  await person({ user: bob }).prefer({ sms: false });
  await notify.chat.newMessage({ to: bob, message, room }, { tx: "none" });
  await advance("0m");

  expect(outbox.sms).toEqual([]);
});
```

### A provider in trouble

`next.<channel>(trouble)` says what the next request runs into. Call it twice for the next two. Somebody with two phones gets two requests. In `outbox` is only what the provider took: a request that was refused is not there.

| Trouble                | What the provider does                     | What Pong does                                                                 |
| ---------------------- | ------------------------------------------ | ------------------------------------------------------------------------------ |
| `"refused"`            | says no                                    | `failed`, and a channel with `unless` goes in its place                        |
| `"address-gone"`       | says that the address does not exist       | the same                                                                       |
| `"unwanted"`           | says that they wanted no more of it before | the same, and the next one does not even try this channel                      |
| `"busy"`               | says: later                                | tries again                                                                    |
| `"timeout"`            | says nothing, and never got it             | tries again if the channel is `idempotent`, and otherwise says `indeterminate` |
| `"crash-after-submit"` | takes it, and the connection breaks        | the same, because from here nobody can tell the two apart                      |

`explain` says why, and `confirm.<channel>` is what a webhook of the provider would say later:

```ts
import { bob, message, room, startWorld } from "src/startWorld";
import { expect, test } from "vitest";

test("nobody knows if it arrived: it is not sent again, and explain says so", async () => {
  const { notify, next, advance, outbox } = startWorld();

  next.sms("crash-after-submit");
  await notify.chat.newMessage({ to: bob, message, room }, { tx: "none" });
  await advance("10m");

  const [explained] = await notify.chat.newMessage.explain({
    to: bob,
    message,
  });

  expect(outbox.sms).toHaveLength(1);
  expect(explained?.channels.sms.at(-1)?.outcome).toEqual({
    status: "indeterminate",
    reason: "crashed",
  });
});

test("the email bounces a day later", async () => {
  const { notify, confirm, advance, outbox } = startWorld();

  await notify.chat.newMessage({ to: bob, message, room }, { tx: "none" });
  await advance("1d");
  await confirm.email(
    { id: `${outbox.email[0]?.id}` },
    { status: "address-gone" },
  );

  const [explained] = await notify.chat.newMessage.explain({
    to: bob,
    message,
  });

  expect(explained?.channels.email.at(-1)?.outcome).toEqual({
    status: "failed",
    reason: "address-gone",
  });
});
```

### Read what happened

If a test fails and you do not see why, for example because an outbox is empty, print the timeline first: what happened, line by line, then `now`, and then what still waits. It has no ids, so it also makes a good snapshot:

```ts
import { bob, message, room, startWorld } from "src/startWorld";
import { expect, test } from "vitest";

test("the way of one message", async () => {
  const { notify, advance, timeline } = startWorld();

  await notify.chat.newMessage({ to: bob, message, room }, { tx: "none" });
  await advance("1m");

  expect(await timeline()).toBe(
    [
      '2026-03-02 11:00:00  chat.newMessage for user "bob": queued',
      '2026-03-02 11:00:00  chat.newMessage by sms for user "bob": submitted',
      '2026-03-02 11:00:00  chat.newMessage by inbox for user "bob": submitted',
      "2026-03-02 11:01:00  now",
      '2026-03-02 12:00:00  chat.newMessage by email for user "bob": waits until then',
    ].join("\n"),
  );
});
```

To check the words of all notifications at once, use `testNotifications` of the skill `preview-notifications`.

## Common Mistakes

### CRITICAL Sending with the `notify` of the app

`notify` from `src/server` writes into the store of the app. The world has a store of its own, so its outbox stays empty, and a test that expects nothing passes for the wrong reason. Take `notify` from the world, and give it to the code under test as an argument. Its type is the same: `type Notify = typeof notify`, with the `notify` of `src/server`.

Source: src/types/TestPong.ts

### HIGH Expecting something before the clock moves

Wrong: `await notify.chat.newMessage(...)`, and then `expect(outbox.sms).toHaveLength(1)`.

Correct: `await advance("0m")` in between. A call only writes the message down. A worker sends it, and in the world `advance` is the worker.

Source: src/types/TestPong.ts

### HIGH Only testing that something is missing

`expect(outbox.email).toEqual([])` also passes if the person has no address, or if the test forgot to send. Say why nothing came: `explain` answers `{ status: "dropped", by: "seen" }`. If it says `by: "gone"`, the id is not in the `people` of this world. For Pong, that person was deleted.

Source: src/types/Outcome.ts

### MEDIUM A person who lacks an address

Wrong:

<!-- snippet: check -->

```ts no-check expect-error=TS2322
import { createTestPong } from "@priemskiyyy/pong/testing";
import { served } from "src/server";
import { bob } from "src/startWorld";

export const world = createTestPong(served, {
  now: new Date("2026-03-02T11:00:00Z"),
  people: { user: [{ ...bob, addresses: { email: "bob@acme.example" } }] },
});
```

Correct: the people of a test have the same shape as those that `people` of your setup returns. Write `null` for an address that they do not have. That is how to test somebody without a phone.

Source: src/types/TestPong.ts

## Version

Targets `@priemskiyyy/pong` 0.2.1.
