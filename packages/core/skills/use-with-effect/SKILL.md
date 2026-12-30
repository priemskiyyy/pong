---
name: use-with-effect
description: "Use when an app is written with Effect 4 and sends notifications with `@priemskiyyy/pong/effect`: declaring them with an Effect Schema and with services in `load`, `access`, `relevant`, `content` and `people`, sending inside of `sql.withTransaction`, running the worker as a layer, and testing all of it. Not for an app without Effect, and not for Effect 3."
metadata:
  purpose: "Teach what is different when Pong lives in an Effect app, so that a send is in the transaction around it, a missing service does not compile, and nobody passes a transaction or runs an Effect by hand."
  type: core
  library: "@priemskiyyy/pong"
  library_version: "0.2.0"
sources:
  - src/effect/utils/Pong.ts
  - src/effect/utils/PongStore.ts
  - src/effect/utils/PongFailure.ts
  - src/effect/types/internal/EffectService.ts
  - src/effect/types/internal/EffectHandle.ts
  - src/effect/types/internal/EffectNotificationOptions.ts
  - priemskiyyy/pong:packages/adapters/postgres/README.md
requires:
  - declare-notifications
  - explain-deliveries
---

# Pong in an Effect app

`@priemskiyyy/pong/effect` has the same words as `@priemskiyyy/pong`. Four things are different: your functions may answer with an Effect, `data` takes an Effect Schema as it is, a send joins the transaction that it is in, and what `serve()` returns is a service.

## Rules

- Import `Pong`, `entity`, `secret` and `plugin` from `@priemskiyyy/pong/effect`, and everything else from `@priemskiyyy/pong`: channels, `preferences` and the other plugins, `link`, `pages`.
- Never look for `tx`. Send inside of `sql.withTransaction`, and the notification commits or is rolled back with it. Wait for every call: if one that you fork and forget is still at work when the transaction ends, Postgres refuses the commit, or the call fails and nobody hears it.
- Everything in one transaction shares one connection. If a send fails while another statement of yours runs next to it, for example with `Effect.all` and `concurrency`, that statement can be rolled back with it. Send after the others, or let the whole transaction fail.
- Give `PongSql` the same `SqlClient` as the rest of the app, by providing that layer once. A send in a transaction of another client is refused, because a rollback would not take it back. Behind a PgBouncer with `max_prepared_statements = 0`, `PgClient` needs `prepare: false`.
- Never call `Effect.runPromise` in `load`, `access`, `relevant`, `content`, `people` or a plugin. Return the Effect, and Pong runs it with your services, and interrupts it if it takes longer than 30 seconds.
- Provide the services to `Notify.worker`, and not to the one who sends. A send asks nobody, except where everybody is, for `at` with a time of day, such as `{ next: "09:00" }`. The services of your own plugins go to `Notify.layer` as well, because they hear about a send.
- `data` has to be plain in its encoded form. Take `Schema.DateFromString`, and not `Schema.Date`. The caller passes a `Date`, the database keeps a text, and `content` gets a `Date`.

## Setup

`Notify.layer` is what your handlers need. `Notify.worker` delivers as long as its scope is open, and finishes what is on its way when it closes.

```ts
// src/services.ts
import { Context, Effect } from "effect";
import type { RoomId, UserId } from "src/ids";
import type { z } from "zod";

type Person = z.infer<typeof UserId>;
type Room = z.infer<typeof RoomId>;

export class Users extends Context.Service<
  Users,
  {
    find: (
      ids: Person[],
    ) => Effect.Effect<
      { id: Person; name: string; locale: string; zone: string }[]
    >;
  }
>()("Users") {}

export class Rooms extends Context.Service<
  Rooms,
  {
    find: (ids: Room[]) => Effect.Effect<{ id: Room; name: string }[]>;
    mayEnter: (person: Person, room: Room) => Effect.Effect<boolean>;
    invite: (person: Person, room: Room) => Effect.Effect<void>;
  }
>()("Rooms") {}
```

```ts
// src/notify.ts
import { link } from "@priemskiyyy/pong";
import { entity, Pong } from "@priemskiyyy/pong/effect";
import { Effect, Schema } from "effect";
import { channels } from "src/channels";
import { RoomId } from "src/ids";
import type { UserId } from "src/ids";
import { Rooms, Users } from "src/services";
import type { z } from "zod";

const room = entity({
  id: RoomId,
  load: (ids) => Rooms.use((rooms) => rooms.find(ids)),
});

const pong = new Pong({
  channels: { inbox: channels.inbox },
  people: {
    user: Effect.fn("people.user")(function* (ids: z.infer<typeof UserId>[]) {
      const users = yield* Users;
      const found = yield* users.find(ids);

      return found.map((user) => ({ ...user, addresses: { inbox: user.id } }));
    }),
  },
  plugins: [],
  mode: "live",
});

const invited = pong.notification({
  kind: "activity",
  to: "user",
  data: { room, until: Schema.DateFromString },
  access: ({ to, room }) =>
    Rooms.use((rooms) => rooms.mayEnter(to.id, room.id)),
  channels: { inbox: "now" },
  content: ({ room, until }) => ({
    title: `You are invited to ${room.name}`,
    text: `Say yes or no until ${until.toDateString()}`,
    opens: link("https://acme.example/invitations"),
  }),
});

export class Notify extends pong.Service<Notify>()("Notify", {
  rooms: { invited },
}) {}
```

The store is a layer on top of the `SqlClient` that your app has already:

```ts
import { PgClient } from "@effect/sql-pg";
import { PongSql } from "@priemskiyyy/pong-postgres/effect";
import { Config, Effect, Layer } from "effect";
import { Notify } from "src/notify";
import { Rooms, Users } from "src/services";

const Database = PgClient.layerConfig({ url: Config.Redacted("DATABASE_URL") });
const Store = PongSql.layer().pipe(Layer.provideMerge(Database));

declare const Services: Layer.Layer<Users | Rooms>;

export const HandlersNeed = Notify.layer.pipe(Layer.provideMerge(Store));

const Worker = Notify.worker.pipe(
  Layer.provide(Services),
  Layer.provide(Store),
);

export const main = PongSql.migrate.pipe(
  Effect.provide(Database),
  Effect.andThen(Layer.launch(Worker)),
);
```

For a first look or a test, `PongStore.memory` of `@priemskiyyy/pong/effect` is such a layer, too. It is a new store wherever it is built. So build `Notify.layer` and `Notify.worker` in one runtime then, or the worker looks into another store than the one you sent to.

## Core Patterns

### Send inside the transaction

```ts
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import type { RoomId, UserId } from "src/ids";
import { Notify } from "src/notify";
import { Rooms } from "src/services";
import type { z } from "zod";

export const invite = Effect.fn("invite")(function* (
  to: { id: z.infer<typeof UserId> },
  room: { id: z.infer<typeof RoomId> },
  until: Date,
) {
  const sql = yield* SqlClient.SqlClient;
  const rooms = yield* Rooms;
  const notify = yield* Notify;

  return yield* rooms
    .invite(to.id, room.id)
    .pipe(
      Effect.andThen(notify.rooms.invited({ to, room, until })),
      sql.withTransaction,
    );
});
```

`seen`, `cancel`, `explain` and `plan` hang on `notify.rooms.invited` as in the core, and each is an Effect. `prefer` is there with `preferences()` in `plugins`, and `news` has `broadcast` as well.

### Everything else is on the class

What `serve()` returns next to `notify` in the core is on `Notify` itself. Each of these needs the store and no `Notify`, and `runWorker`, `confirm` and `served` need the services of your notifications or your people, too. If you have plugins of your own, each of them needs what those need:

```ts
import { Effect } from "effect";
import type { UserId } from "src/ids";
import { Notify } from "src/notify";
import type { z } from "zod";

type User = { id: z.infer<typeof UserId> };

// Without a process that stays: from a cron, or after a request.
export const cron = Notify.runWorker;

export const readInbox = (user: User) => Notify.person({ user }).inbox();

// For the hooks of pong-react. `user` comes from your own session.
export const answer = (request: Request, user: User) =>
  Notify.respond(request, { as: { user } });

// The same app for the tools of the core, such as createTestPong and createPreview.
export const served = Notify.served;
```

`Notify.confirm.email(...)` is there for a channel with `confirms: "webhook"`, and `Notify.unsubscribe(token)` for news.

`runWorker` needs a connection of its own, also inside of a transaction, and it cannot be interrupted while it waits for one. So call it outside.

### Write a plugin that asks your services

```ts
import { plugin } from "@priemskiyyy/pong/effect";
import { Context, Effect } from "effect";

class Flags extends Context.Service<
  Flags,
  { isPaused: Effect.Effect<boolean> }
>()("Flags") {}

class Metrics extends Context.Service<
  Metrics,
  { count: (name: string) => Effect.Effect<void> }
>()("Metrics") {}

export const pausing = plugin({
  name: "pausing",
  before: () =>
    Effect.gen(function* () {
      const flags = yield* Flags;

      if (yield* flags.isPaused) {
        return { status: "drop" };
      }

      return { status: "go" };
    }),
  after: ({ type }) => Metrics.use((metrics) => metrics.count(type)),
});
```

`before` runs in the worker and in `plan`. `after` runs wherever something happens, also where you send. It is not in your transaction, and it goes on if whoever sent is interrupted. If the transaction is rolled back, `after` has heard "queued" anyway.

Take the `plugin` of `@priemskiyyy/pong` only for functions without an Effect. If one of its `after` answers with an Effect, nobody runs it, and the console says so.

### Handle what fails

A send fails with one error, `PongFailure`, whose tag is `PongError`. A store that is away is `STORE_UNAVAILABLE`, and `cause` is what your client said. Everything else is misuse, and trying again does not help.

```ts
import { Effect } from "effect";
import type { UserId } from "src/ids";
import { Notify } from "src/notify";
import type { z } from "zod";

export const readInbox = (user: { id: z.infer<typeof UserId> }) =>
  Notify.person({ user })
    .inbox()
    .pipe(
      Effect.retry({
        times: 3,
        while: ({ code }) => code === "STORE_UNAVAILABLE",
      }),
    );
```

Try a whole transaction again, and never only the send inside of it: after a deadlock, the other half of the locks is still yours.

### Test it

`createTestPong` holds the clock. The people are those of the test, and your services answer for everything else:

<!-- snippet: check -->

```ts no-check
import { createTestPong } from "@priemskiyyy/pong/testing";
import { PongStore } from "@priemskiyyy/pong/effect";
import { Effect, Layer } from "effect";
import { Notify } from "src/notify";
import { RoomId, UserId } from "src/ids";
import { Rooms, Users } from "src/services";
import { expect, test } from "vitest";

const room = { id: RoomId.parse("design"), name: "Design" };

const bob = {
  id: UserId.parse("bob"),
  name: "Bob",
  locale: "en",
  zone: "Europe/Berlin",
  addresses: { inbox: UserId.parse("bob") },
};

const services = Layer.mergeAll(
  PongStore.memory,
  Layer.succeed(Users, { find: () => Effect.succeed([bob]) }),
  Layer.succeed(Rooms, {
    find: () => Effect.succeed([room]),
    mayEnter: () => Effect.succeed(false),
    invite: () => Effect.void,
  }),
);

test("whoever may not enter hears nothing", async () => {
  const served = await Effect.runPromise(
    Effect.provide(Notify.served, services),
  );

  const { notify, advance, outbox } = createTestPong(served, {
    now: new Date("2026-05-01T12:00:00Z"),
    people: { user: [bob] },
  });

  await notify.rooms.invited(
    { to: bob, room, until: new Date("2026-05-08T00:00:00Z") },
    { tx: "none" },
  );
  await advance("1m");

  expect(outbox.inbox).toEqual([]);
});
```

With `it.effect` of `@effect/vitest`, the clock of Pong is the `TestClock`: send, `TestClock.adjust("1 hour")`, `Notify.runWorker`. That clock starts in 1970.

## Common Mistakes

### Sending outside of the transaction

```ts
import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import type { RoomId, UserId } from "src/ids";
import { Notify } from "src/notify";
import { Rooms } from "src/services";
import type { z } from "zod";

export const inviteWrong = Effect.fn("inviteWrong")(function* (
  to: { id: z.infer<typeof UserId> },
  room: { id: z.infer<typeof RoomId> },
) {
  const sql = yield* SqlClient.SqlClient;
  const rooms = yield* Rooms;
  const notify = yield* Notify;

  yield* sql.withTransaction(rooms.invite(to.id, room.id));
  // Wrong: the transaction is over.
  yield* notify.rooms.invited({ to, room, until: new Date() });
});
```

If the process ends between the two, somebody is invited and never hears of it. Put both into `sql.withTransaction`.

### A service that nobody provides

Effect names what is missing where you run the program: `Type 'Rooms' is not assignable to type 'never'`. Provide it to `Notify.worker`. Never make the error go away with a cast: the worker would then stop at every message.

### `Schema.Date` in `data`

The error says that the encoded form must be plain data. A message waits in a database, which keeps a date as a text. Take `Schema.DateFromString`.
