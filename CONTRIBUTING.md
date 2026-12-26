# Contributing

Use Node 22.18, 24.11 or 26 and the pnpm version in `package.json`. Run `pnpm install --frozen-lockfile`, then `pnpm check` before you submit a change, and read its output.

## Layout

| Folder                            | Holds                                                                                                     |
| --------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `packages/core/src/types`         | public types, one per file. What nobody outside may see is in `internal/`                                 |
| `packages/core/src/utils`         | public functions and classes, one per file                                                                |
| `packages/core/src/engine`        | the rules, by step: setup, sending, delivering, settling, working. They know a store only by its contract |
| `packages/core/src/store`         | `memory()`                                                                                                |
| `packages/core/src/testing`       | `createTestPong`, `testNotifications`, `testChannel`, `testStore` and `checkLock`, the entry `./testing`  |
| `packages/core/src/development`   | the page of `development()` and the preview, the entry `./development`                                    |
| `packages/core/src/examples`      | one example of every notification, and its words on every channel                                         |
| `packages/core/src/lock`          | `pong.lock.json`: what a deploy would do to messages that wait                                            |
| `packages/core/src/cli`           | the command `pong`                                                                                        |
| `packages/core/src/laws`          | a plain test for every law of `docs/project/how-it-works.md`, through the public API                      |
| `packages/core/src/oracles`       | a second, simple model of the rules, and the histories that compare the two                               |
| `packages/core/src/races`         | servers, workers and a provider for tear, which decides who goes first and who dies                       |
| `packages/core/src/sqlite`        | a store on SQLite, for the tests only                                                                     |
| `packages/core/src/effect`        | the Effect entry, on top of the same types                                                                |
| `packages/core/src/sample`        | a small app with everything in it. The contracts and the measurements use it, and nothing of it ships     |
| `packages/core/src/contracts`     | what must not compile, by topic                                                                           |
| `packages/core/skills`            | skills for coding agents. They ship with the package                                                      |
| `packages/adapters/postgres`      | the store for Postgres. Its `src/runs` are the crash run and the load run                                 |
| `packages/adapters/resend`        | emails with Resend. Its `src/testing` has a small server that answers like Resend                         |
| `packages/adapters/expo`          | pushes with Expo, with a small server that answers like Expo                                              |
| `packages/adapters/slack`         | messages with Slack, with a small server that answers like Slack                                          |
| `packages/adapters/twilio`        | SMS with Twilio, with a small server that answers like Twilio                                             |
| `packages/adapters/opentelemetry` | spans from a request to its delivery, with the real SDK in its tests                                      |
| `docs`                            | the documentation site. Most pages include a skill or a README, and the reference is made from the types  |
| `scripts`                         | the checks of the repository                                                                              |
| `evals`                           | five tickets for an agent that has only the package, and hidden tests that grade it                       |
| `tools/typescript-7`              | the second compiler                                                                                       |

Imports inside a package start with `src/`. Package roots list their exports one by one, and no other file re-exports anything.

## The checks

`pnpm check` builds the packages and then runs all of them. The adapter reads the types of the core from its build, so run `pnpm build` after you changed the core and before you check types alone. Each check also runs alone. Most take seconds, and the oracles, the races and the package a few minutes.

| Command                  | Fails when                                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------- |
| `pnpm lint:typescript`   | something does not compile, on TypeScript 6 or 7                                                   |
| `pnpm lint:eslint`       | the style is broken. Every message names the alternative                                           |
| `pnpm test:lint`         | a lint rule stopped working, or has no probe that it must refuse                                   |
| `pnpm lint:words`        | an em dash, an emoji or a generated-by line got in                                                 |
| `pnpm test:contracts`    | a mistake compiles, is refused for another reason, or gets another message than the one on record  |
| `pnpm test:any`          | a name, a written type or the answer of a function is `any`, also if nobody wrote it               |
| `pnpm test:scale`        | 200 notifications cost the compiler more than the limit                                            |
| `pnpm verify:snippets`   | an example of a README or a skill does not compile, or nobody would check it                       |
| `pnpm build:docs`        | the documentation site cannot be built, or a public name has no comment                            |
| `pnpm verify:docs`       | a page of it names an anchor, a test, a command or a version that is not there                     |
| `pnpm lint:skills`       | a skill does not have the form that TanStack Intent expects                                        |
| `pnpm test:unit`         | a test fails. One of them asks an editor for its completions                                       |
| `pnpm test:oracles`      | the engine and the model of the oracles disagree about a history                                   |
| `pnpm test:races`        | tear finds an order of events that breaks a law                                                    |
| `pnpm test:sqlite`       | a law breaks on SQLite, or that store breaks the contract                                          |
| `pnpm test:races:sqlite` | tear finds an order of events that breaks a law on SQLite                                          |
| `pnpm test:races:effect` | tear finds an order of fibers in which the Effect entry breaks a law                               |
| `pnpm test:postgres`     | a law breaks on Postgres, or the store does not keep the contract with one of the three drivers    |
| `pnpm lint:prettier`     | a file is not formatted. `pnpm format` does it                                                     |
| `pnpm test:package`      | the package cannot be built, packed, installed and used, or shows an `any`                         |
| `pnpm test:evals`        | our own solution of the five tickets no longer passes, or an app in which nobody did anything does |

`pnpm test:mutations` breaks every law once, on copies of the repository, and fails if something that should notice does not. `pnpm test:mutations:postgres` does the same with the rules of the SQL. They take minutes, so they are jobs of their own in CI. `pnpm test:mutations complaint` runs only the bugs with that word.

## Can an agent write Pong?

That is a claim, so it is measured, and by hand: it costs money, and no two answers are the same. Do it after a change of a skill.

1. `node evals/run.mjs prepare <an empty folder outside of the repository>` makes a small app with the package of today, installed as from npm.
2. Give that folder to an agent that has never seen this repository, with one sentence: do the five tickets in `TICKETS.md`, read nothing outside of this folder, and nobody can answer questions.
3. `node evals/run.mjs grade <folder>` runs tests that the agent never saw, and lists every `any`, `as`, `!` and silenced error.

It passes if all five are green, without a question and without an excuse. The results stand in `docs/project/verification.md`.

## Postgres

`scripts/with-postgres.mjs` starts a server of its own for one command, in `.artifacts` and without a port, and removes it afterwards. It needs the programs of Postgres 14 or newer, `initdb` and `pg_ctl`. It finds them on Debian and in your `PATH`, or in the folder that `PONG_POSTGRES_BIN` names. That is also how to try another version.

Three runs are no tests, and they are not part of `pnpm check`:

| Command          | What it does                                                                                                                                                                                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm run:crash` | Four servers send to a provider over HTTP. They are killed, frozen and cut off from Postgres. At the end, what was committed is compared with what arrived. A minute, or as long as `PONG_SECONDS` says. Run it for ten minutes before a release               |
| `pnpm run:load`  | Puts 50,000 emails into the queue and sends sign-in codes. It fails if 99 of 100 are not with the provider after 500 ms. Nothing else may use the machine meanwhile                                                                                            |
| `pnpm run:real`  | Talks to the real Resend and Expo. Needs `RESEND_API_KEY`, and a key that can only send is enough. Three emails go to the addresses that Resend has for tests, and the pushes to a token that no phone has. Behind a proxy, set `NODE_USE_ENV_PROXY=1` as well |

## When a check fails

- **An oracle** prints a line with `ORACLE_SEED` and `ORACLE_PATH`. It plays exactly that history again. One half of the campaigns has a fixed seed and the other a new one each time, so a run in CI can find something that yours did not.
- **tear** prints a token. Run the command of `test:races`, or of `test:races:effect`, with `--replay <token>`, from the root. Another folder is another history.
- Before you change either model, read the law again. One of the two is wrong, and it is not always the engine.

## Code

ESLint enforces every rule that it can check, and `pnpm test:lint` proves each one that was chosen here. Of the two presets it proves that they are there. Change a rule and its probe together. What it cannot check:

- One line of comment, and only for what is not obvious. A public export has one or two sentences that explain the contract, and an `@example`.
- Handlers are named `handle*`, helpers after what they return. A class only for an owner of state, with `#private` fields.
- Close every union with `assertUnreachable` or a table with `satisfies`.
- What can happen on a normal day is an answer with a `status`. Only misuse throws, as a `PongError` with a code.
- Fields that belong together are an object: `order: { id, name }`, never `orderId`.
- **Open an issue before you change a public name or type.**

## Tests

Write the test for a law first, and watch it fail once. A check that was never seen failing proves nothing: break the code on purpose, see which check notices, and say so in the pull request. If it breaks a law, add it to `scripts/mutations.mjs`, with everything that has to notice it.

A contract is a `@ts-expect-error` with a reason, on the line above the mistake. After a change, run `pnpm test:contracts --update` and **read** the difference in `contracts.messages.txt`. It is what somebody will read at night.

## Skills

A change to an API that a skill describes updates the skill in the same commit.

## Words

Short sentences, plain words. No em dashes, no emojis, no generated-by lines, in code, documentation and commit messages. Say plainly what was not verified.
