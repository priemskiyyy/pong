---
name: preview-notifications
description: "Use when you want to see what an app sends with `@priemskiyyy/pong` without sending it: running it on your own computer with `development()`, reading `/outbox.json`, writing examples, looking at every notification in every channel and language with `createPreview` or `pong preview`, rendering all of them in a test with `testNotifications`, and asking with `plan()` when something would go. Not for testing rules such as quiet hours, and not for finding out why a real message did not arrive."
metadata:
  purpose: "Teach how to look at the real words and the real times of a notification before anybody else does, so that no person gets a message that says undefined, that is empty, or that nobody has ever read in their language."
  type: core
  library: "@priemskiyyy/pong"
  library_version: "0.0.0"
sources:
  - src/development/development.ts
  - src/development/createPreview.ts
  - src/testing/testNotifications.ts
  - src/types/ExamplesOf.ts
  - src/types/Planned.ts
  - src/cli/USAGE.ts
requires:
  - declare-notifications
---

# Looking at notifications

There are three ways to look, and none of them sends anything:

| You want to see                              | Use                                                  |
| -------------------------------------------- | ---------------------------------------------------- |
| what your running app would have sent        | `mode: development()`, and `http://localhost:4400`   |
| every notification, channel and language     | examples, and `pnpm exec pong preview`               |
| when one would go to one person, and why not | `plan()`, or "What if" on the page of `pong preview` |

## Rules

- Look at what you changed. After you write or change a notification, run `pnpm exec pong preview --json` and read the words.
- Give each notification one example, and one more wherever the words depend on the data: one message and five, a long name, a missing author.
- Give one person for each language that you write in.
- Describe in one file, and start in another. The file that exports `served` must not start a worker or a server, because the command and the tests load it.
- `development()` is for your own computer. In production the worker refuses to start with it.

## Setup

```ts
// src/pong.ts
import { entity, memory, pages, Pong } from "@priemskiyyy/pong";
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

export const { notification, serve } = new Pong({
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
  plugins: [],
  mode: process.env.NODE_ENV === "production" ? "live" : development(),
});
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
  channels: { inbox: "now", email: { after: "1h", unless: "seen" } },
  group: { by: ({ room }) => room, within: "2m" },
  content: ({ message, room, count }) => ({
    title: `${message.author.name} in ${room.name}`,
    text: count === 1 ? message.text : `${count} new messages`,
    opens: app.room(room),
  }),
});
```

```ts
// src/server.ts
import * as chat from "src/chat.notifications";
import { serve } from "src/pong";

export const served = serve({ chat });
export const { notify, worker, person } = served;
```

`data` is what you would send, and `loaded` is what the entities would find. A notification without entities has no `loaded`. Your database is not asked. A notification without an example does not compile:

```ts
// src/examples.ts
import type { ExamplesOf } from "@priemskiyyy/pong";
import { Email, MessageId, RoomId, UserId } from "src/ids";
import type { served } from "src/server";

const room = { id: RoomId.parse("design"), name: "Design" };

const message = {
  id: MessageId.parse("m1"),
  text: "The logo is ready",
  author: { name: "Ann" },
};

export const examples = {
  chat: {
    newMessage: [
      { data: { message, room }, loaded: { message, room } },
      // A name as long as you allow.
      {
        data: { message, room },
        loaded: { message, room: { ...room, name: "Design ".repeat(12) } },
      },
    ],
  },
} satisfies ExamplesOf<typeof served>;

const bob = {
  id: UserId.parse("bob"),
  name: "Bob",
  locale: "en",
  zone: "Europe/Berlin",
  addresses: {
    inbox: UserId.parse("bob"),
    email: Email.parse("bob@acme.example"),
    sms: null,
  },
};

/** One for each language that you write in. */
export const people = { user: [bob, { ...bob, locale: "uk" }] };
```

The command looks for `pong.config.ts` where it runs, next to your `package.json`:

```ts
// pong.config.ts
import { createPreview } from "@priemskiyyy/pong/development";
import { examples, people } from "src/examples";
import { served } from "src/server";

export const preview = createPreview(served, { examples, people });
```

Node reads simple TypeScript by itself. For `paths` in `tsconfig.json`, for JSX and for everything else that a bundler does, add `tsx`, and `pong` uses it: `pnpm add -D tsx`. Bun needs nothing: `bunx --bun pong preview`.

## Core Patterns

### Look at what the running app sent

Start the app and its worker as always, and do what sends something. `http://localhost:4400` shows what would have been sent, what waits and why something was stopped. The same as data:

```sh
curl -s localhost:4400/outbox.json
```

| Field     | Holds                                                                          |
| --------- | ------------------------------------------------------------------------------ |
| `sent`    | what a provider would have got: channel, address and content, the newest first |
| `waiting` | what is planned, until when, and what it waits for                             |
| `stopped` | what did not go, and why                                                       |
| `errors`  | what your own code threw                                                       |

The page and the data show the newest 500 messages, and everything that still waits. After `forget()`, nothing of that person is left there.

Do not wait an hour for an email that goes after an hour. Skip there, or to whatever comes next:

```sh
curl -s -X POST localhost:4400/skip -d by=1h
curl -s -X POST localhost:4400/skip -d by=next
```

### Look at every notification

```sh
pnpm exec pong preview          # a page on http://localhost:4401
pnpm exec pong preview --json   # the same as data. Ends with 1 if one is broken
```

"Broken" means that `content` threw, or that a text says `undefined`, `NaN`, `[object Object]` or `Invalid Date`. A text that says `null` is not found, because it can be a word like any other.

Each example is shown again without the fields that may be missing, as "example 1 without note". You do not have to write those yourself.

If `content` uses `now`, the page shows the words for the time when each channel would go. `--json` and `testNotifications` show them for this moment.

### Render all of them in a test

```ts
import { testNotifications } from "@priemskiyyy/pong/testing";
import { examples, people } from "src/examples";
import { served } from "src/server";
import { test } from "vitest";

testNotifications(served, { test, examples, people });
```

One test for each notification, channel and person, also without the fields that may be missing. A new notification is in it as soon as it has an example.

### Ask when it would go

`plan()` takes what a send takes, and sends nothing. It knows what this person switched off, their night and what they already got. It throws if nobody could say who that is, or if one of your plugins throws, because then nobody knows:

```ts
import type { MessageId, RoomId, UserId } from "src/ids";
import { notify } from "src/server";
import type { z } from "zod";

export const whenWouldItGo = async (given: {
  to: { id: z.infer<typeof UserId> };
  message: { id: z.infer<typeof MessageId> };
  room: { id: z.infer<typeof RoomId> };
}) => {
  const planned = await notify.chat.newMessage.plan(given);

  if (planned.status !== "queued") {
    return planned.status;
  }

  const { email } = planned.channels;

  // { at: 2026-03-02T12:00:00.000Z, outcome: { status: "submitted" }, held: null }
  return email;
};
```

## Common Mistakes

### CRITICAL The file with `served` starts something

Wrong: `await worker.start()` at the end of `src/server.ts`.

`pong preview`, `pong check` and every test load this file, so each of them would start a worker, and in the worst case one that sends. Correct: a file of its own, such as `src/worker.ts`, that imports `worker` and starts it.

Source: src/cli/loadPreview.ts

### HIGH Examples in which everything fits

Wrong: one example with "Bob", "Hi" and the number 1.

It is green, and the first real message is cut off, or says "1 new messages". Correct: one example for each branch of `content`, and one with the longest text that you allow.

Source: src/types/ExamplesOf.ts

### HIGH A type written next to the examples

Wrong: `const examples: ExamplesOf<typeof served> = { ... }` works too, but whoever imports it no longer sees which examples there are.

Correct: `{ ... } satisfies ExamplesOf<typeof served>`.

Source: src/types/ExamplesOf.ts

### MEDIUM `React is not defined`

The `jsx` in `tsconfig.json` is `preserve`, as in many Next.js apps, so `tsx` does not know what to do with it. Correct: a second file, `tsconfig.pong.json`, with `{ "extends": "./tsconfig.json", "compilerOptions": { "jsx": "react-jsx" } }`, and `TSX_TSCONFIG_PATH=tsconfig.pong.json pnpm exec pong preview`.

Source: src/cli/loadModule.ts

## Version

Targets `@priemskiyyy/pong` 0.0.0.
