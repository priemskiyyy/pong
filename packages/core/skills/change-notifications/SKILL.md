---
name: change-notifications
description: "Use when changing a notification of `@priemskiyyy/pong` that is already live: renaming it, removing it, adding or removing a field of `data`, changing a schema, a kind, a channel or who gets it, and when `pong check` or `checkLock` fails, or `pong.lock.json` is old. Explains what a deploy would do to messages that wait. Not for writing a new notification, and not for migrating the tables of the store."
metadata:
  purpose: "Teach which changes lose messages that wait in the database under the old name and with the old data, and how to make each of them in a way that loses nothing."
  type: core
  library: "@priemskiyyy/pong"
  library_version: "0.1.0"
sources:
  - src/lock/compareLock.ts
  - src/testing/checkLock.ts
  - src/types/CheckedLock.ts
  - src/utils/Pong.ts
  - src/cli/check/check.ts
requires:
  - declare-notifications
  - preview-notifications
---

# Changing a notification that is live

A message can wait for an hour or a month. It waits in your database under its name, such as `chat.newMessage`, and with the data that you sent. After a deploy, the new code reads the old data. If it does not fit, the message is lost, with the outcome `outdated`.

`pong.lock.json` remembers every name with its kind, its channels and its examples. `pong check` asks the schemas of today if they still take what may wait.

## Rules

- Give an example for each value that `data` can have: one for each word of an enum, and one for each kind of a union. The file only knows what your examples show, and each of them without the fields that may be missing, or with `null` where the schema takes it.
- Write fixed values into the examples. With `new Date()` in one of them, the file is old again on every run.
- Commit `pong.lock.json`, and run `pong check` in CI on every pull request.
- Never write into `pong.lock.json` by hand, and never delete it to get green. It is the only thing that knows what waits.
- After a change, run `pnpm exec pong check --update`. It writes only if nothing breaks.
- Use `--accept <name>` only if nothing waits, or if a person said that it may be lost. Ask them. It is not yours to decide.

## Setup

`pong check` needs the examples and the `pong.config.ts` of the skill `preview-notifications`. Then, once:

```sh
pnpm exec pong check --update
git add pong.lock.json
```

And in CI:

```sh
pnpm exec pong check
```

| Ends with | Means                                                             |
| --------- | ----------------------------------------------------------------- |
| 0         | nothing breaks, and the file is up to date                        |
| 1         | something breaks, or the file does not know the newest things yet |
| 2         | the app or the file could not be read                             |

`--json` prints `status` (`current`, `old`, `written` or `broken`), and the lists `breaks`, `warnings` and `news`, each with `name`, `reason` and `why`.

## Core Patterns

### What a change does

| Change                                          | What waits                     | `pong check`           |
| ----------------------------------------------- | ------------------------------ | ---------------------- |
| a new notification or channel                   | is not touched                 | the file is old        |
| other words in `content`                        | goes with the new words        | nothing                |
| another `access` or `relevant`                  | goes, if the new one says yes  | nothing                |
| another time, such as `after` or `expires`      | keeps the old time             | nothing                |
| a new field that is optional or has a default   | goes                           | the file is old        |
| a new field that has to be there                | is lost                        | breaks: `outdated`     |
| a field is gone                                 | goes                           | the file is old        |
| a schema takes less than before                 | is lost if it does not fit     | breaks: `outdated`     |
| a field becomes an `entity`, or stops being one | is lost, unless it has an `id` | breaks if it is lost   |
| a field finds another `entity` with such an id  | goes, about something else     | nothing, so rename it  |
| a field becomes a `secret()`                    | is lost                        | breaks: `outdated`     |
| a `secret()` becomes open                       | goes with the sealed text      | breaks: `outdated`     |
| a `secret()` takes less than before             | is lost if it does not fit     | nothing, see below     |
| another name, with `renamed`                    | goes                           | the file is old        |
| another name, and nobody says so                | is lost                        | breaks: `gone`         |
| `to` is another kind of person                  | is lost                        | breaks: `other-people` |
| a channel is gone                               | is lost on this channel        | warns: `channel-gone`  |
| another `kind`                                  | goes by the new rules          | warns: `other-kind`    |

No secret is ever written into `pong.lock.json`, so nobody can say whether an old one still fits. If you make its schema stricter, ask a person how long such a message waits, or do it in two deploys, as below.

### Give it another name

The name is `<feature>.<export>`, so moving it to another file or renaming the export is enough to change it. Say what it was called:

```ts
import { app, notification, room, serve } from "src/pong";

export const invited = notification({
  kind: "activity",
  to: "user",
  data: { room },
  access: "everyone",
  channels: { email: "now" },
  content: ({ room }) => ({
    title: `You are invited to ${room.name}`,
    text: "Say yes or no",
    opens: app.room(room),
  }),
});

export const served = serve(
  { rooms: { invited } },
  { renamed: { "team.invitation": "rooms.invited" } },
);
```

Leave that line there. Besides what waits, it carries over what people switched off.

### Add a field that has to be there

Give it a default. Everything that is sent from now on says it, and what waits gets the default:

```ts
import { app, notification, room } from "src/pong";
import { z } from "zod";

export const invited = notification({
  kind: "activity",
  to: "user",
  data: { room, role: z.enum(["guest", "editor"]).default("guest") },
  access: "everyone",
  channels: { email: "now" },
  content: ({ room, role }) => ({
    title: `You are invited to ${room.name}`,
    text: `You will be ${role}`,
    opens: app.room(room),
  }),
});
```

If there is no honest default, make it `.optional()`, and write in `content` what to say without it.

### Take something away

Two deploys. The first one stops sending it, and keeps the notification or the old value of the schema. The second one removes it, when nothing waits any more. How long that is, you see in `after`, `at` and `expires` of the notification. Then a person says yes: `pnpm exec pong check --accept team.invitation`.

### In your own code

`checkLock` gives the same lists to a test or to a script of yours. `lock` is the file after `JSON.parse`, or `null` if there is none yet:

```ts
import { checkLock } from "@priemskiyyy/pong/testing";
import { examples } from "src/examples";
import { served } from "src/server";

export const listProblems = async (lock: object | null) => {
  const { breaks, warnings } = await checkLock(served, { examples, lock });

  return [...breaks, ...warnings].map(
    ({ name, reason, why }) => `${name} (${reason}): ${why}`,
  );
};
```

## Common Mistakes

### CRITICAL Accepting to get green

Wrong: CI says `chat.newMessage (outdated)`, so `pong check --accept chat.newMessage`.

Every message of this kind that waits right now is thrown away by the next deploy. Correct: read `why`, and give the new field a default, or keep the old value in the schema. Accept only what a person agreed to lose.

Source: src/cli/check/getStatus.ts

### CRITICAL A conflict in the lock file

Wrong: take one side, or delete the file and write a new one.

Then nobody remembers what the other branch had sent. Correct: take the file of the main branch, and run `pnpm exec pong check --update`. It adds what your branch has.

Source: src/lock/readLock.ts

### HIGH Changing the examples until it is quiet

The old examples are in the lock file, and `pong check` asks about those. New examples do not hide a problem, and they do not solve it. Change the schema.

Source: src/lock/sortOld.ts

### MEDIUM Rollback

`pong check` looks forward only. If you roll back a deploy, the old code finds data that the new one stored. A new field is fine, because the old code does not look at it. A new value in an `enum` is not: the old code calls it `outdated`.

Source: src/lock/compareLock.ts

## Version

Targets `@priemskiyyy/pong` 0.1.0.
