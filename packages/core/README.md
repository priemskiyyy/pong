# @priemskiyyy/pong

Notifications for a TypeScript server: describe one once, and Pong sends it by push, email, SMS, Slack or inbox, and explains what came of it.

No runtime dependencies, ESM only, no side effects on import.

**Not ready for production.** It is tested in memory and on Postgres 14 to 18, and one email has reached a real mailbox. No push has reached a real phone yet, and no SMS has left it. [The repository](https://github.com/priemskiyyy/pong) has the channels for Resend, Expo, Twilio and Slack, and [a page](https://github.com/priemskiyyy/pong/blob/main/docs/project/verification.md) that says what was run and what was not.

## An email in five minutes

<!-- #region start -->

No key, no account and no database. You need Node 22.18 or newer, or Bun. In an empty folder:

```sh
pnpm init
npm pkg set type=module
pnpm add @priemskiyyy/pong zod
```

One file, `src/hello.ts`. It describes a notification, starts a worker, and sends it:

```ts
// src/hello.ts
import { channel, link, memory, Pong } from "@priemskiyyy/pong";
import { development } from "@priemskiyyy/pong/development";
import { z } from "zod";

const pong = new Pong({
  store: memory(),
  mode: development(),
  channels: {
    email: channel({
      address: z.email(),
      content: ({ title, text, link }) => ({
        subject: title,
        text: `${text}\n\n${link}`,
      }),
      send: async () => {
        throw new Error("There is no provider yet");
      },
    }),
  },
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "Europe/Berlin",
        addresses: { email: `${id}@acme.example` },
      })),
  },
  plugins: [],
});

const welcome = pong.notification({
  kind: "activity",
  to: "user",
  data: { from: z.string() },
  access: "everyone",
  channels: { email: "now" },
  content: ({ from }) => ({
    title: `${from} says hello`,
    text: "Good to have you.",
    opens: link("https://acme.example"),
  }),
});

const { notify, worker } = pong.serve({ account: { welcome } });
const running = await worker.start();

if (running.status === "failed") {
  throw running.error;
}

await notify.account.welcome(
  { to: { id: "bob" }, from: "Ann" },
  { tx: "none" },
);
```

```sh
node src/hello.ts
```

It stays up until you press Ctrl+C. Open <http://localhost:4400>: the email is there, as Bob would see it. `development()` runs everything for real, except that nothing leaves your computer: `send` is never called.

Four words of it decide something:

| Word                 | Why it has to be there                                                                                                                              |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kind: "activity"`   | something happened: it can wait for the morning and be switched off. `"urgent"` is a sign-in code or a call, and `"news"` goes only to who said yes |
| `access: "everyone"` | everybody may read it. Otherwise a function that Pong asks again right before each channel                                                          |
| `opens: link("...")` | where a click goes. A channel gets it as `link`                                                                                                     |
| `{ tx: "none" }`     | there is no transaction here. With a database, `{ tx }` is yours, and what is rolled back is never sent                                             |

Pong escapes nothing. If a channel sends HTML, use React Email or escape what people typed: a title often holds a name.

What comes next:

| When                                        | Do this                                                                                                                                                                                                        |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| it should really arrive                     | `mode: process.env.NODE_ENV === "production" ? "live" : development()`, and a channel that sends, such as [`@priemskiyyy/pong-resend`](https://github.com/priemskiyyy/pong/tree/main/packages/adapters/resend) |
| it should survive a restart                 | [`@priemskiyyy/pong-postgres`](https://github.com/priemskiyyy/pong/tree/main/packages/adapters/postgres). `memory()` forgets what waits when the process ends                                                  |
| the app needs an inbox or a settings screen | `served.respond()` on the server, and [`@priemskiyyy/pong-react`](https://github.com/priemskiyyy/pong/tree/main/packages/react) in the app                                                                     |
| the app is written with Effect 4            | the skill [use-with-effect](https://github.com/priemskiyyy/pong/tree/main/packages/core/skills/use-with-effect/SKILL.md). It has everything of this page with services and layers                              |
| somebody changes something later            | a test with `createTestPong`, examples for every notification, and `pong check` in CI                                                                                                                          |

<!-- #endregion start -->

## What is in it

| Import                          | Holds                                                                                                                                                                                                                              |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@priemskiyyy/pong`             | `Pong`, `channel`, `entity`, `secret`, `pages`, `link`, the plugins, the `memory()` store, `PongError` and the types                                                                                                               |
| `@priemskiyyy/pong/development` | `development()`: a page with everything that would have been sent, what waits and why something was stopped. `createPreview()`: a page with every notification on every channel and in every language                              |
| `@priemskiyyy/pong/testing`     | `createTestPong` for an app: people, a clock and an outbox. `testNotifications` renders every example. `checkLock` says what the next deploy would lose. `testStore` and `testChannel` are for whoever writes a store or a channel |
| `@priemskiyyy/pong/effect`      | The same words for an app with Effect 4: `Pong`, `entity`, `secret`, `plugin` and `PongStore`. A send joins the transaction around it, and a service that is missing does not compile                                              |
| `pong`, the command             | `pong check`, `pong explain` and `pong preview`                                                                                                                                                                                    |

## The command

<!-- #region command -->

```sh
pnpm exec pong preview                             # a page with every notification, channel and language
pnpm exec pong check                               # would the next deploy lose what waits?
pnpm exec pong explain user:bob account.welcome    # why did it arrive, or not?
```

Each has `--json`. The command reads `pong.config.ts`, where you give one example for each notification:

```ts
// pong.config.ts
import { createPreview } from "@priemskiyyy/pong/development";
import { examples, people } from "src/examples";
import { served } from "src/server";

export const preview = createPreview(served, { examples, people });
```

`pong check` compares the examples with `pong.lock.json`, which you commit. Names and data wait in your database, so a field that has to be there from today on, or a notification with another name, would lose messages. Run it in CI.

Node reads simple TypeScript by itself. For path aliases, JSX and everything else that a bundler does, add `tsx`, and `pong` uses it. Bun needs nothing.

<!-- #endregion command -->

## For coding agents

Seven skills ship with the package, and [llms.txt](llms.txt) lists them:

| Skill                                                          | For                                                          |
| -------------------------------------------------------------- | ------------------------------------------------------------ |
| [declare-notifications](skills/declare-notifications/SKILL.md) | describing a notification: kind, access, channels and when   |
| [test-notifications](skills/test-notifications/SKILL.md)       | testing it with a clock and an outbox                        |
| [preview-notifications](skills/preview-notifications/SKILL.md) | looking at the words and the times, before anybody gets them |
| [change-notifications](skills/change-notifications/SKILL.md)   | changing one that is live, and `pong check`                  |
| [explain-deliveries](skills/explain-deliveries/SKILL.md)       | sending, running a worker, and why something did not arrive  |
| [write-channel](skills/write-channel/SKILL.md)                 | connecting a provider                                        |
| [use-with-effect](skills/use-with-effect/SKILL.md)             | an app with Effect 4                                         |

Every mistake that does not compile, with the message you get: [contracts.messages.txt](https://github.com/priemskiyyy/pong/blob/main/packages/core/contracts.messages.txt).

## License

MIT
