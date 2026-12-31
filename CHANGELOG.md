# Changelog

## @priemskiyyy/pong 0.2.1 - 2026-12-31

- Data and dates of another JavaScript realm are data and dates. A test in Jest runs in a realm of its own, so what `await response.json()` and `structuredClone()` give there comes from another one. A finished server is hardly affected, because it has one realm. Something of a class is refused as before.
  - A notification refused such data with `INVALID_DATA`.
  - `at` refused such a `Date` with `INVALID_DATA`, as a day that it does not know.
  - A plugin that waits `until` such a `Date` was told that it has to answer, and was asked again later.
  - An address from `people`, or the content that a channel makes, stopped the message when such an object was in it. `threw` told that, and nothing was sent.

## @priemskiyyy/pong 0.2.0 - 2026-12-30

- **Breaking:** a time of the day has two digits for the hour: write `"08:00"` for `"8:00"` in `at` and `quietHours()`, or it does not compile. Times with one digit that are in your database are still read, as with a zero before them. A time that was sent before is stored as a moment, so nothing that waits changes.
- **Breaking:** a time that the clocks skip in spring is the first moment after it. With clocks that go from 02:00 to 03:00, `{ next: "02:30" }`, `{ on, time: "02:30" }` and quiet hours until 02:30 mean 03:00 in that night, and not 03:30.
- **Breaking:** where the clocks go back in autumn, a time comes twice, and `next` only takes the first one, so nothing goes out twice in that night. An app that plans the next one after each sent two of them, and now sends one. Whoever asks for `{ next: "02:30" }` after the first one gets the one of the day after, also at 02:15 the second time. `on` took the first one before, and quiet hours still end at whichever comes next.
- `access` also takes a decision of `@priemskiyyy/grant`, by its shape. `yes` sends. `no` does not, and `explain`, the timeline, the page and the command say why: the outcome has it in `decision`. `unknown` is not a no: it is asked again like a check that threw, and after four times the outcome is `failed`, `threw`. Nothing has to be changed, and nothing that is stored changes. Whoever reads outcomes by hand gets a new field only where `access` answers with a decision.
- The page of `development()` no longer shows a message as sent and as waiting when it leaves while the page is read.
- A duration can be in milliseconds: `"500ms"`.
- Times come from `@priemskiyyy/noon`, which is built into the package. There is nothing to install. Its license is in the package, in `dist/noon`.

## @priemskiyyy/pong-expo 0.2.0 - 2026-12-30

- Requires `@priemskiyyy/pong` 0.2. It has no other change.

## @priemskiyyy/pong-chime 0.2.0 - 2026-12-30

- Also takes `@priemskiyyy/chime` 0.2. The envelope is the same in both, so an app may have either of them, whatever the server has.
- Requires `@priemskiyyy/pong` and `@priemskiyyy/pong-expo` 0.2.

## @priemskiyyy/pong-opentelemetry 0.2.0 - 2026-12-30

- Requires `@priemskiyyy/pong` 0.2. It has no other change.

## @priemskiyyy/pong-postgres 0.2.0 - 2026-12-30

- Requires `@priemskiyyy/pong` 0.2. It has no other change.

## @priemskiyyy/pong-react 0.2.0 - 2026-12-30

- Requires `@priemskiyyy/pong` 0.2. It has no other change.

## @priemskiyyy/pong-resend 0.2.0 - 2026-12-30

- Requires `@priemskiyyy/pong` 0.2. It has no other change.

## @priemskiyyy/pong-slack 0.2.0 - 2026-12-30

- Requires `@priemskiyyy/pong` 0.2. It has no other change.

## @priemskiyyy/pong-twilio 0.2.0 - 2026-12-30

- Requires `@priemskiyyy/pong` 0.2. It has no other change.

## @priemskiyyy/pong 0.1.0 - 2026-12-28

- The public types, checked by more than 200 mistakes that do not compile, against the real Zod 4, Valibot, ArkType, `react-email` 6, `ts-pattern` and `effect` 4.
- `PongError`, with a `code` to branch on.
- A notification that was given to `serve()` without a feature does not compile, and the message says what to write.
- The core, in memory: `Pong`, `serve`, sending in a transaction, groups, `unless`, planning and moving, `again`, `cancel`, `seen`, `explain`, `broadcast`, an inbox, settings, `forget`, a worker, and confirmations of a provider. The plugins `preferences`, `consent`, `secrets`, `quietHours`, `limits` and `analytics`, and `plugin` for your own.
- `memory()`, a store that behaves like a database with transactions and locks, and forgets everything with the process.
- `@priemskiyyy/pong-postgres`: `postgres({ pool })` for `pg`, `postgres({ sql })` for postgres.js and `postgres({ db, sql })` for Drizzle, with `migrate()` and `history`, which is 30 days if you say nothing.
- `batch` of a channel: what is due together goes out in one request, and after a doubt exactly the same request comes again. What does not stand in a batch, such as an email with an attachment, goes alone: `fits` says so.
- `@priemskiyyy/pong-resend`: `resend()` for emails with React Email, and `resendWebhook()` for what became of them.
- Several addresses for one person and channel, such as every phone, and `gone` in `people`, which hears of a dead one.
- `confirms: { after, check }`, for a provider that has to be asked later what became of a message.
- A channel with `confirms` has to give the `id` of what it sent, or it does not compile. `Answer<"webhook">` is that answer.
- `@priemskiyyy/pong-expo`: `expo()` for pushes to every phone, with receipts.
- `now` in `access`, `relevant` and `content`: the clock that Pong uses, so a test, a plan and the preview show the right time.
- `person().settings()` holds only what this kind of person can switch, also in `all`.
- `to.who` in `quietHours`, in plugins and in every event: the kind of person. `Recipient<typeof people>`, `Moment<typeof people>` and `PongEvent<typeof people>` know the ids, and a plugin that was made for other people does not compile.
- `createTestPong`, `testStore` and `testChannel`, from `@priemskiyyy/pong/testing`.
- `@priemskiyyy/pong/development`: `development()` runs the real engine on your computer and sends nothing, with a page, `/outbox.json` and a clock that skips. `createPreview()` is a page with every notification on every channel and in every language.
- `plan()` on every notification: when each channel would go, and why not. `timeline()` of a test world: what happened, line by line.
- Examples for every notification with `ExamplesOf`, and `testNotifications`, which renders them all, also without the fields that may be missing.
- `pong.lock.json`, `checkLock` and `pong check`: what the next deploy would lose.
- The command `pong` with `check`, `explain` and `preview`, each with `--json`.
- `served.respond(request, { as })`: one route that answers the hooks of an app, for the person that your session names.
- `@priemskiyyy/pong-react`: `createPongReact()` with `useInbox` and `useSettings`, and `listSettings()` with a title for every switch, or it does not compile.
- `opens: "page"` of a channel: `send` gets the page of the app instead of its link, with only the fields that its schema takes.
- `@priemskiyyy/pong-chime`: `chime()` for pushes that open the right page of an app with Chime.
- `sendWithExpo()` of `@priemskiyyy/pong-expo`: pushes that carry data of your own.
- `@priemskiyyy/pong/effect`: `Pong`, `entity` and `secret` for an app with Effect 4. `class Notify extends pong.Service<Notify>()("Notify", { chat }) {}` is `serve()` as a service. A send joins the transaction around it, a missing service does not compile, and the worker is a layer. Failures are `PongFailure`.
- `plugin` of `@priemskiyyy/pong/effect`, for a plugin of your own whose functions answer with an Effect. What it needs shows up in the type of the layer and of the worker.
- What was made with `entity`, `plugin` or `Pong` of the Effect entry does not compile in a `Pong` of the core.
- `PongSql` of `@priemskiyyy/pong-postgres/effect`: the store on the `SqlClient` that the app has. `PongStore.memory` is the one for tests.
- `@priemskiyyy/pong-slack`: `slack()` for messages in a channel of Slack, at most one in a second and never twice.
- `@priemskiyyy/pong-twilio`: `twilio()` for SMS, also with a code in them, and `twilioWebhook()` for what became of them.
- `@priemskiyyy/pong-opentelemetry`: `opentelemetry({ api })`. A delivery is a span in the trace of the request that sent it, also days later and on another server.
- `at: { on: "2026-03-03", time: "09:00" }`: that day, at nine where the person is. For whom that is over, it goes out now.
- `explain({ to })` without a field of the data: everything of this notification that somebody got.
- `unwanted`, for whoever told the provider before that they want no more of it: an answer of `send`, a word of `confirm`, and a reason in `explain`. The next message does not try this channel, with or without `preferences()`. `twilio()` says it after "STOP", and a second number of the same person still gets SMS.
- A documentation site, with a reference that is made from the types, and a page that says what was run and what was not.
- Eight skills for coding agents: `declare-notifications`, `test-notifications`, `preview-notifications`, `change-notifications`, `explain-deliveries`, `write-channel`, `use-with-effect` and `build-inbox`, and an `llms.txt`.

## @priemskiyyy/pong-expo 0.1.0 - 2026-12-28

- First release.

## @priemskiyyy/pong-chime 0.1.0 - 2026-12-28

- First release.

## @priemskiyyy/pong-opentelemetry 0.1.0 - 2026-12-28

- First release.

## @priemskiyyy/pong-postgres 0.1.0 - 2026-12-28

- First release.

## @priemskiyyy/pong-react 0.1.0 - 2026-12-28

- First release.

## @priemskiyyy/pong-resend 0.1.0 - 2026-12-28

- First release.

## @priemskiyyy/pong-slack 0.1.0 - 2026-12-28

- First release.

## @priemskiyyy/pong-twilio 0.1.0 - 2026-12-28

- First release.
