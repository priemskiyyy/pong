---
name: declare-notifications
description: "Use when adding or changing a notification with `@priemskiyyy/pong`: choosing its kind, saying who may see it, picking its channels and when each of them goes, keeping a sign-in code off the lock screen, grouping, and reading a type error of `notification()`. Not for writing a channel for a provider, and not for UI toasts inside a running app."
metadata:
  purpose: "Teach how to describe a notification once, so that a message can never go to somebody who may not see it, a secret can never show up on a lock screen, and what could go wrong is a type error with a sentence that says what to do."
  type: core
  library: "@priemskiyyy/pong"
  library_version: "0.2.1"
sources:
  - src/types/internal/NotificationOptions.ts
  - src/types/internal/ChannelUse.ts
  - src/types/internal/ListedChannels.ts
  - src/types/When.ts
  - src/types/SendOptions.ts
  - src/utils/entity.ts
  - src/utils/secret.ts
  - priemskiyyy/pong:packages/core/contracts.messages.txt
requires: []
---

# Declaring notifications

`memory()` forgets what waits at a restart, so it is for development and tests. `@priemskiyyy/pong-postgres` keeps it in your database. `@priemskiyyy/pong-resend` sends emails, and `@priemskiyyy/pong-expo` pushes. The parts for a React app follow. For another provider, read the skill `write-channel`.

## Rules

- Describe every notification once, in `<feature>.notifications.ts`, and give all of them to `serve()`. What is not listed there cannot be sent.
- Pass ids, never loaded rows. Pong reads the data again right before every channel, so a message that was edited or deleted is never sent as it was.
- Write `access` for everything that not everybody may see. `"everyone"` is a decision, not a default.
- Send inside your transaction with `{ tx }`. Write `{ tx: "none" }` only where there is none.
- Put a code or a token into `secret()`. Only the own content of a channel with `secrets: "allowed"` can read it.
- Pong escapes nothing. Whoever writes HTML in a channel escapes what people typed, or uses React Email.
- Never cast an id or silence an error. The sentence in the error says what to do.
- Look at what you wrote before you say that it is done: the skill `preview-notifications` shows every channel and language. If there is a `pong.lock.json`, give an example and run `pnpm exec pong check --update`. If the notification is live already, read `change-notifications` first.

## Setup

```ts
// src/pong.ts
import {
  consent,
  entity,
  memory,
  pages,
  Pong,
  preferences,
  secrets,
} from "@priemskiyyy/pong";
import { development } from "@priemskiyyy/pong/development";
import { channels } from "src/channels";
import { db } from "src/db";
import { MessageId, RoomId } from "src/ids";
import type { Email, UserId } from "src/ids";
import { vault } from "src/vault";
import { z } from "zod";

export const app = pages(
  {
    home: { schema: z.object({}) },
    room: { schema: z.object({ id: RoomId }) },
    signIn: { schema: z.object({}) },
  },
  {
    home: () => "/",
    room: ({ id }) => `/rooms/${id}`,
    signIn: () => "/sign-in",
  },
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
    // Somebody without an account. The id is the address.
    guest: async (emails: z.infer<typeof Email>[]) =>
      emails.map((id) => ({
        id,
        locale: "en",
        zone: "Europe/Berlin",
        addresses: { email: id },
      })),
  },
  plugins: [
    preferences(),
    consent({ url: "https://acme.example/unsubscribe" }),
    secrets(vault),
  ],
  mode: process.env.NODE_ENV === "production" ? "live" : development(),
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

```ts
// src/server.ts
import * as chat from "src/chat.notifications";
import { pong } from "src/pong";
import * as summaries from "src/summaries.notifications";

export const { notify, worker, person } = pong.serve({ chat, summaries });
```

A person needs an `id`, a `locale`, a `zone` and `addresses`. Everything else that `people` returns is there for `content`.

## Core Patterns

### Choose the kind

| `kind`       | For                              | What it means                                                               | Not sent any more after |
| ------------ | -------------------------------- | --------------------------------------------------------------------------- | ----------------------- |
| `"urgent"`   | a sign-in code, an incoming call | goes first, ignores quiet hours, cannot be switched off, wait or be grouped | 10 minutes              |
| `"activity"` | something happened               | can be switched off, wait, be grouped, or be off by default                 | a day                   |
| `"news"`     | a newsletter, a new feature      | only for people who said yes, with a link to leave. Needs `consent()`       | 3 days                  |

`expires: "30s"` says something else for one notification. The time counts from when each channel is due: the call, `at`, or the end of `after`.

### Ask `@priemskiyyy/grant` who may see it

`access` takes a decision of [Grant](https://github.com/priemskiyyy/grant) as it is:

```ts
import { grant } from "src/grant";
import { app, notification, room } from "src/pong";

export const roomRenamed = notification({
  kind: "activity",
  to: "user",
  data: { room },
  access: async ({ to, room }) => {
    const outcome = await grant.for(to.id);

    // Nobody can say it now, and what throws here is tried again.
    if (outcome.status === "unavailable") {
      throw outcome.error;
    }

    return outcome.rights.room.read(room);
  },
  channels: { inbox: "now" },
  content: ({ room }) => ({
    title: `${room.name} has a new name`,
    text: "",
    opens: app.room(room),
  }),
});
```

| The answer    | What becomes of the message                                                                                                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `true`, `yes` | it goes                                                                                                                                                                                                |
| `false`, `no` | it is `dropped` by `access`. `explain` has the answer of Grant in `decision`, such as `{ status: "no", because: "never", rule: "closed" }`                                                             |
| `unknown`     | that is not a no: Pong asks again a minute later, as after an error. After the fourth time it is `failed`, `threw`, and each `threw` event says what was missing, such as a field that `load` left out |

### Say when each channel goes

| Write                                         | Meaning                                                                                 |
| --------------------------------------------- | --------------------------------------------------------------------------------------- |
| `email: "now"`                                | right away                                                                              |
| `sms: { unless: "email" }`                    | only if there is no email address, the email was refused, or the person switched it off |
| `email: { after: "1h", unless: "seen" }`      | in an hour, unless they saw it                                                          |
| `email: { default: "off" }`                   | off, until the person switches it on                                                    |
| `email: { when: { unless: "sms" }, content }` | next to its own content, the time is in `when`                                          |

### Send a code

A secret is stored sealed, and only the own content of a channel that may carry it gets it. The common `content` is what a lock screen and an inbox show, so it cannot read the code.

```ts
import { app, notification } from "src/pong";
import { secret } from "@priemskiyyy/pong";
import { z } from "zod";

export const signInCode = notification({
  kind: "urgent",
  to: "user",
  data: { attempt: z.object({ id: z.string() }), code: secret(z.string()) },
  access: "everyone",
  channels: {
    email: {
      content: ({ code }) => ({ subject: "Your code", text: code }),
    },
    sms: {
      when: { unless: "email" },
      content: ({ code }) => ({ text: `${code} is your code` }),
    },
  },
  expires: "10m",
  content: () => ({
    title: "Your sign-in code",
    text: "Open the app",
    opens: app.signIn({}),
  }),
});
```

### Give every event an id

The same data for the same person is sent once. That is what makes a retried job harmless, and it needs something in `data` that is different each time: `attempt` above, a payment, a call. Without it, the second sign-in code counts as the first one, `duplicate` is the answer, and nothing is sent. Look at the answer, or let `analytics()` report it: it is an event too.

Two options say something else than "all of `data`, for ever":

- `unique: ({ message }) => message`: for this person, only this decides if it is the same. Whatever came first counts.
- `again: { after: "1m" }`: after that, the same data counts as new. For a button "Send again", where a double click is still one message. As long as the last one waits, for example for the morning, there is no second one.

### Plan it, and take it back

A job calls `plan` every evening, for the next morning:

```ts
// src/summaries.notifications.ts
import { db } from "src/db";
import { app, notification } from "src/pong";
import { z } from "zod";

export const morning = notification({
  kind: "activity",
  to: "user",
  data: { day: z.iso.date() },
  access: "everyone",
  relevant: async ({ to }) => (await db.openTasks(to.id)) > 0,
  channels: { email: "now" },
  content: () => ({
    title: "Your day",
    text: "This is still open",
    opens: app.home({}),
  }),
});
```

```ts
import type { UserId } from "src/ids";
import { notify } from "src/server";
import type { z } from "zod";

type Given = { to: { id: z.infer<typeof UserId> }; day: string };

export const plan = ({ to, day }: Given) =>
  notify.summaries.morning(
    { to, day },
    { tx: "none", at: { on: day, time: "09:00" } },
  );

export const skip = ({ to, day }: Given) =>
  notify.summaries.morning.cancel({ to, day });
```

- `at: { on: "2026-03-03", time: "09:00" }` is nine o'clock on that day, where the person is. Pong reads their `zone` from `people`, so do no arithmetic with it. For whom that moment is over, it goes out now, and `expires` counts from now.
- `at: { next: "09:00" }` is the next time that it is nine where the person is, so it can be today. In the evening here, that is still this morning's date in Honolulu. If you mean a certain day, say `on`.
- Write `"08:00"`, and not `"8:00"`. In the night in which the clocks skip `"02:30"`, it goes at 03:00, as soon as they have moved. In the night in which they show it twice, the first one counts: whoever asks for the next one after that gets the one of the day after.
- `at: new Date(...)` is the same moment for everybody.
- `relevant` is asked right before each channel: is it still true? `access` asks: may they see it? Both read the data of that moment, and `now` is its time: `relevant: ({ party, now }) => party.starts > now`. Never ask `Date.now()` there or in `content`. In a test, in a plan and in the preview, only `now` is right.
- The same call with an `at` moves what still waits, and the answer is `moved`, also with the same time. Once nothing waits any more, it is a `duplicate`. Nobody gets it twice because of that.
- `cancel` without `to` is for everybody. Afterwards the same data can be sent again, so a job that runs once more plans it once more. A `broadcast` that is still at work has not written everybody down, so to stop all of it, say no in `relevant` as well.
- `to` can be a list, and the answer is one, too. An empty list sends nothing, and somebody who is in it twice gets one message.

### Answers to everyday questions

| I want to                                                 | Write                                                                                                                                                                                                                        |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| push, or else a text message, or else an email            | `{ push: "now", sms: { unless: "push" }, email: { unless: "sms" } }`. It is never two of them: if the provider is busy, Pong goes on with the push until it expires, and if nobody knows whether it arrived, that is the end |
| send one message if somebody is mentioned **and** follows | `why: z.enum(["mention", "follow"])` in `data`, `unique` without it, and send to the mentioned people first                                                                                                                  |
| not send to the author                                    | leave them out of `to`. Pong does not know who did it                                                                                                                                                                        |
| not push while they are looking at it                     | `push: { after: "5s", unless: "seen" }`, and your app calls `notify.x.y.seen(...)`                                                                                                                                           |
| not remind of what has begun                              | `relevant: ({ party, now }) => party.starts > now`                                                                                                                                                                           |
| mute one chat                                             | it is your data: `relevant: async ({ to, room }) => !(await db.isMuted(to.id, room.id))`                                                                                                                                     |
| remind every day with the same words                      | `again: { after: "20h" }`                                                                                                                                                                                                    |
| never more than three a day                               | `limit: { max: 3, within: "1d" }`                                                                                                                                                                                            |
| use one channel only, this time                           | `{ tx, only: ["email"] }`                                                                                                                                                                                                    |
| write to somebody without an account                      | a second kind of person in `people`, such as `guest`, whose id is the address, and `to: "guest"`                                                                                                                             |
| have one person in two workspaces                         | the id is an object: `{ user, workspace }`                                                                                                                                                                                   |
| write in their language                                   | `to.locale` in `content`                                                                                                                                                                                                     |
| let everybody choose their quiet hours                    | `quietHours(async ({ id }: Recipient<typeof people>) => ...)`. With several kinds of people, ask `to.who` first                                                                                                              |
| let them switch off one notification, or all push         | `preferences()` in `plugins`, `notify.x.y.prefer({ to, channels: { email: false } })`, or `person({ user }).prefer({ push: false })`                                                                                         |
| delete an account                                         | `person({ user }).forget()`                                                                                                                                                                                                  |

### Send, and ask later

```ts
import type { MessageId, RoomId, UserId } from "src/ids";
import { db } from "src/db";
import { notify } from "src/server";
import type { z } from "zod";

type Given = {
  to: { id: z.infer<typeof UserId> };
  message: { id: z.infer<typeof MessageId> };
  room: { id: z.infer<typeof RoomId> };
};

export const post = ({ to, message, room }: Given) =>
  db.transaction((tx) => notify.chat.newMessage({ to, message, room }, { tx }));

export const read = ({ to, room }: Given) =>
  notify.chat.newMessage.seen({ to, room });

export const why = ({ to, room }: Given) =>
  notify.chat.newMessage.explain({ to, room });
```

`explain` only reads, so `explain({ to })` is enough for everything of this notification that somebody got. `seen` and `cancel` need at least one field of the data.

`{ tx }` needs a store that knows your database. `memory()` does not: it throws, and only takes `{ tx: "none" }` or the `tx` of a test world.

## Common Mistakes

### CRITICAL A secret in the common content

Wrong:

<!-- snippet: check -->

```ts no-check expect-error=TS2339
import { app, notification } from "src/pong";
import { secret } from "@priemskiyyy/pong";
import { z } from "zod";

export const signInCode = notification({
  kind: "urgent",
  to: "user",
  data: { code: secret(z.string()) },
  access: "everyone",
  channels: { sms: "now" },
  content: ({ code }) => ({
    title: code,
    text: "",
    opens: app.signIn({}),
  }),
});
```

Correct: give the channel its own content, as in "Send a code". The common content ends up on lock screens and in inboxes.

Source: src/types/internal/OwnMessage.ts

### HIGH A channel this person has no address for

Wrong:

<!-- snippet: check -->

```ts no-check expect-error=TS2322
import { app, notification, room } from "src/pong";

export const moved = notification({
  kind: "activity",
  to: "user",
  data: { room },
  access: "everyone",
  channels: { fax: "now" },
  content: ({ room }) => ({
    title: room.name,
    text: "Moved",
    opens: app.room(room),
  }),
});
```

Correct: add the address to `people` in the setup, or use a channel this kind of person has. The error names the one or the other.

Source: src/types/internal/UnreachableChannel.ts

### HIGH Forgetting the transaction

Wrong:

<!-- snippet: check -->

```ts no-check expect-error=TS2554
import type { MessageId, RoomId, UserId } from "src/ids";
import { notify } from "src/server";
import type { z } from "zod";

export const post = (
  to: { id: z.infer<typeof UserId> },
  message: { id: z.infer<typeof MessageId> },
  room: { id: z.infer<typeof RoomId> },
) => notify.chat.newMessage({ to, message, room });
```

Correct: `notify.chat.newMessage({ to, message, room }, { tx })`. Without the transaction, the message goes out although the data was rolled back.

Source: src/types/SendOptions.ts

### HIGH Writing down a type that Pong infers

Wrong:

<!-- snippet: check -->

```ts no-check expect-error=TS2322
import { app, room } from "src/pong";
import { channels } from "src/channels";
import { db } from "src/db";
import { consent, memory, Pong } from "@priemskiyyy/pong";
import type { Plugin } from "@priemskiyyy/pong";

const plugins: Plugin[] = [consent({ url: "https://acme.com/leave" })];

export const pong = new Pong({
  store: memory(),
  channels: { email: channels.email },
  people: {
    user: async (ids: Parameters<typeof db.users>[0]) => {
      const users = await db.users(ids);

      return users.map((user) => ({
        ...user,
        addresses: { email: user.email },
      }));
    },
  },
  plugins,
  mode: "live",
});

export const issue = pong.notification({
  kind: "news",
  to: "user",
  data: { room },
  access: "everyone",
  channels: { email: "now" },
  content: ({ room }) => ({
    title: room.name,
    text: "",
    opens: app.room(room),
  }),
});
```

Correct: `const plugins = [consent({ ... })]`. A `Plugin[]` forgets which plugins are in it, so nothing is allowed that needs one: no `news`, no `secret()`, no `prefer`. The same goes for `Notification`, which forgets its data and its channels.

Source: src/types/internal/UnlockedBy.ts

### MEDIUM Two channels that wait for each other

`email: { unless: "sms" }` next to `sms: { unless: "email" }` compiles, and `notification()` throws `INVALID_CONFIGURATION`, because neither would ever go. Let one of them go `"now"`.

Source: src/types/When.ts

## Version

Targets `@priemskiyyy/pong` 0.2.1.
