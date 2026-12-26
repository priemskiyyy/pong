---
description: "What each check of Pong proves and what it does not, what was run on a real Postgres, what was tried with the real Resend and Expo, and what nobody has ever seen: a push on a phone, a real SMS or Slack message."
---

# Verification

This page says what was run, and what was not. It does not count tests. Run the checks and read what they say.

::: warning What nobody has seen yet
**No phone has rung, and no SMS or Slack message has ever left Pong.** One single email has reached a real mailbox. No webhook of a real provider has arrived. No app has used it in production. Everything was tested against servers that stand in for the providers, and a small part also [with the real Resend and Expo](#with-the-real-provider).
:::

## What each check proves

`pnpm check` runs all of them, and it has to be green before anything is merged.

| Command                                           | Proves                                                                                                                                                                   | Does not prove                                                                                |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `pnpm lint:typescript`                            | All packages compile on TypeScript 6 and 7, against the real types of every SDK                                                                                          | That a server answers as those types say                                                      |
| `pnpm test:contracts`                             | Each mistake on [the list](/reference/mistakes) is refused, for the right reason and with that message                                                                   | That we thought of every mistake                                                              |
| `pnpm test:any`                                   | No name, type or answer of a public function is `any`                                                                                                                    |                                                                                               |
| `pnpm test:scale`                                 | 200 notifications stay below a limit of work for the compiler, counted in types                                                                                          | How it feels in your editor                                                                   |
| `pnpm test:unit`                                  | Every law and every adapter, with the store in memory                                                                                                                    | Whatever only a database does                                                                 |
| `pnpm test:sqlite`                                | The same on a second store that shares no answer with the first                                                                                                          | That you can use SQLite: that store is only for tests                                         |
| `pnpm test:postgres`                              | The same on a real Postgres, the newest that is installed, with `pg`, postgres.js and Drizzle, and for some with the `SqlClient` of Effect                               | A hosted Postgres                                                                             |
| `pnpm test:oracles`                               | The engine agrees with a second, simple model of the rules, for generated histories                                                                                      | What neither of them knows                                                                    |
| `pnpm test:races`, `test:races:sqlite`            | No order of events that [tear](https://github.com/anomalyco/tear) found breaks a law, while servers, workers and a provider run and die                                  | Every order. It also cannot order the statements of Postgres, so the crash run below is there |
| `pnpm test:races:effect`                          | The same for the fibers of the Effect entry                                                                                                                              |                                                                                               |
| `pnpm test:package`                               | Every package is packed, installed into an empty app, compiled there on TypeScript 6 and 7, and run on Node                                                              | Bundlers, and other runtimes than Node and, for a part, Bun                                   |
| `pnpm test:evals`                                 | The hidden tests that grade a coding agent accept our own solution, and refuse an app in which nobody did anything                                                       | That an agent passes them. [That was measured by hand](#can-a-coding-agent-use-it)            |
| `pnpm verify:snippets`                            | Every example in the READMEs, the skills and on this site compiles, and those that are tests pass. The short ones in the reference are only read for mistakes of writing | Your code around it                                                                           |
| `pnpm build:docs`, `verify:docs`                  | This site builds, no link or anchor is dead, every test that it names exists, and the versions it names are those of the packages                                        | That a sentence is true                                                                       |
| `pnpm lint:eslint`, `test:lint`                   | The style holds, and every rule still refuses what it should                                                                                                             |                                                                                               |
| `pnpm lint:prettier`, `lint:words`, `lint:skills` | Format, words, and the form of the skills                                                                                                                                |                                                                                               |

## Does a check notice anything?

A test that was never seen failing proves little. So a script breaks the code on purpose, one bug at a time, in a copy, and fails if a test that should notice does not.

| Command                        | Breaks                                            |
| ------------------------------ | ------------------------------------------------- |
| `pnpm test:mutations`          | every law, every adapter and the pages            |
| `pnpm test:mutations:postgres` | the rules that stand in the SQL, on a real server |

It only knows the bugs that somebody planted.

## Runs with real processes

These are no tests. They take minutes, and somebody has to read the result.

| Command          | What happens                                                                                                                                      | Last run                                                                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm run:crash` | Four servers send over HTTP while they are killed, frozen and cut off from Postgres. At the end, what was committed is compared with what arrived | 2026-12-25, 10 minutes: 795 kills, 996 cut connections, 74,378 committed. 11,790 of them were forgotten on their way. For all others, what Pong says agreed with what had arrived |
| `pnpm run:load`  | 50,000 emails wait, and 300 sign-in codes are sent. 99 of 100 have to be with the provider within 500 ms                                          | 2026-12-25: 103 ms at 10 emails a second, and 70 ms without a limit                                                                                                               |

All of that was one machine, with a server of Postgres 16 next to it. Nobody has measured a network in between.

The crash run also went through PgBouncer 1.22 in transaction mode, for 45 seconds: 62 kills, 36 cut connections, 1,463 committed. What Pong says agreed with what had arrived.

## Each provider

The small servers were written from the code of each SDK and from what can be found about its API. Only a small part of them was [compared with the real provider](#with-the-real-provider). Every message that a test signs is signed by the test itself.

| Package                                     | Tested with                                                                                                                            | Never tried                                     |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| [Resend](/channels/resend)                  | the real SDK 6.51 and a small server. Most of it also with 6.32, 6.36 and 6.40                                                         | a real webhook, a wrong key, other mail apps    |
| [Expo](/channels/expo)                      | the real SDK 8.1 and a small server, also with 5.0 to 8.0                                                                              | a phone, a receipt of Apple or Google           |
| [Chime](/channels/chime)                    | the same server, and the real `decodeEnvelope()` of Chime reads what arrives there                                                     | a phone                                         |
| [Twilio](/channels/twilio)                  | the real SDK 6.4 and a small server, also with 5.0 and 6.0                                                                             | a real account, a real SMS, a webhook of Twilio |
| [Slack](/channels/slack)                    | the real SDK 8.10 and a small server. All but one test also with 7.0.1 to 8.0                                                          | a real workspace                                |
| [OpenTelemetry](/running/opentelemetry)     | the real SDK 3.2 and 2.12, and the exporter that it has for tests. A small app from 1.9 on. [A real Jaeger](#with-a-real-jaeger)       | a paid service, a collector, many spans at once |
| [Trace and Flare](/running/trace-and-flare) | the real packages 0.1.1, and the mock adapters that they ship                                                                          | a real provider behind them                     |
| [React](/guide/inbox)                       | React 18.3 and 19.3 in jsdom, with a real Pong on the server. The example app of Chime in Chromium, and [a small app](#in-a-small-app) | a phone                                         |
| [Postgres](/running/postgres)               | Postgres 14 to 18 on one machine, with pg 8.23, postgres.js 4.3, Drizzle 0.45 and `@effect/sql-pg` 4.2, and through PgBouncer 1.22     | a hosted Postgres                               |

If a provider behaves differently from what we read, no check here would say so.

## With the real provider

On 25 December 2026, `pnpm run:real` talked to the real Resend and the real Expo for the first time. It is not part of `pnpm check`, because it needs a key and sends six emails to the addresses that Resend has for tests.

| Provider | What was seen                                                                                                                                                                                                                                                                                                  |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resend   | An answer gets lost, Pong asks again with the same key, and Resend says that it has seen it and gives the same id. The same for a batch, also if one address in it is wrong. While the domain of the sender is not verified, the emails wait. An email with a file goes alone, next to the batch of the others |
| Expo     | It takes every field of a push, and says that a token which no phone has is dead. The app hears it, and the push ends as `failed`. With a wrong access token, the pushes wait                                                                                                                                  |

On the same day, one email went to a real Gmail address. It was in the inbox within the same minute, and the title, the text and the button were there. Nobody has looked at another mail app, at a thread, or at the button to unsubscribe.

It was worth it. The small server said that a domain which is not verified is the fault of one email. With the real one, all emails would have been lost, and nobody would have heard why.

## In a small app

On the same day, the packed packages were installed into a small app outside of this repository: `pg`, `pong-react` in a page built with Vite, and the server and the worker as two processes. A script used it in Chromium, and everything went as it should:

- A message appears in the inbox and as an email, and one from a transaction that was rolled back appears nowhere.
- A switch is still off after a reload, and `explain` says that this is why no email left.
- The email server takes a message and breaks. The same request comes again with the same key, and there is one email.
- The worker is killed. What was sent meanwhile goes out when a new one starts.
- Somebody else signs in on the same page, and sees nothing of the person before.
- News reach only those who said yes, and the link in them ends that.

The app was written for this, by somebody who knows Pong. That is not the same as the app of somebody else.

## With a real Jaeger

On 25 December 2026, the same small app sent its spans to Jaeger 2.23, with the real SDK in the server and in the worker. One message was sent, and the email server broke the first request. Jaeger showed one trace over both processes: the request, the message in the inbox, and both tries of the email with their HTTP requests inside. The first try was marked as an error. The words of the message, the address and the id of the person were not in it.

## Can a coding agent use it?

Five agents that had never seen this repository each got a small app with the package installed, five tickets, and nobody to ask. Tests that they did not know graded them. All five passed. One of them had no skills, only the README and the types, and passed as well, so this does not show that the skills help. Five are few. [The tickets](https://github.com/priemskiyyy/pong/blob/main/evals/app/TICKETS.md) are in the repository.

## What somebody has to do by hand

Before the first release, a person with an account has to see:

1. the webhook of Resend come back, and an email in more mail apps than Gmail on an iPhone
2. a push ring on an iPhone and on an Android phone
3. the token of an app that was deleted from a phone, reported as dead
4. a message in a real Slack channel, and an SMS with a code
5. a hosted Postgres, and a trace in the service that you pay for

Until then, "not ready for production" stays on every page that says it.
