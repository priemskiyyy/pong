# @priemskiyyy/pong-postgres

Postgres for [Pong](https://github.com/priemskiyyy/pong). Notifications wait in the database of your app and commit with your own transaction: rolled back means never sent, and committed means never lost.

**Not ready for production.** It was tested on Postgres 14 to 18, with pg 8.23, postgres.js 4.3 and Drizzle 0.45 on one machine, and through [PgBouncer](#good-to-know). No hosted Postgres has been tried.

## Install

```sh
pnpm add @priemskiyyy/pong @priemskiyyy/pong-postgres
```

## Set it up

Give it what you already talk to your database with. Here that is a pool of `pg`. How to describe channels, people and notifications is in the [README of the core](https://github.com/priemskiyyy/pong/blob/main/packages/core/README.md):

```ts
// src/database.ts
import { Pool } from "pg";

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const report = (error: Error) => {
  console.error("A connection to Postgres broke", error);
};

// pg asks for both. If a connection breaks and nobody listens to it, that ends the process: here one that nobody uses, and below one in a transaction of yours.
pool.on("error", report);
pool.on("connect", (client) => {
  client.on("error", report);
});
```

```ts
// src/pong.ts
import { link, Pong } from "@priemskiyyy/pong";
import { development } from "@priemskiyyy/pong/development";
import { postgres } from "@priemskiyyy/pong-postgres";
import { channels } from "src/channels";
import { pool } from "src/database";
import { db } from "src/db";
import type { UserId } from "src/ids";
import { z } from "zod";

export const store = postgres({ pool });

const pong = new Pong({
  store,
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

const invited = pong.notification({
  kind: "activity",
  to: "user",
  data: { team: z.string() },
  access: "everyone",
  channels: { email: "now" },
  content: ({ team }) => ({
    title: `You are invited to ${team}`,
    text: "Say yes or no",
    opens: link("https://acme.example/invitations"),
  }),
});

export const { notify, worker } = pong.serve({ team: { invited } });
```

Create the tables before the first server starts, and after every update of this package:

```ts
import { store } from "src/pong";

await store.migrate();
```

`migrate()` creates a schema called `pong` and touches nothing else. It runs all of it or nothing, and several servers may call it at the same time.

If your servers may not create tables, run it once with a role that may, for example in your deploy. For the servers, this is enough:

```sql
grant usage on schema pong to app;
grant select, insert, update, delete on all tables in schema pong to app;
```

The second line only counts for tables that exist, so run it after every `migrate()`.

Nothing leaves until a worker runs. In a process that stays:

```ts
import { worker } from "src/pong";

const running = await worker.start();

if (running.status === "failed") {
  throw running.error;
}
```

Without such a process, call `await worker.run()` from a cron. With `development()`, no message leaves your computer, and in production the worker refuses to start with it: use `mode: "live"` there.

## Send inside your transaction

`tx` takes the connection on which you said `begin`:

```ts
import { pool } from "src/database";
import type { UserId } from "src/ids";
import { notify } from "src/pong";
import type { z } from "zod";

export const invite = async (
  to: { id: z.infer<typeof UserId> },
  team: string,
) => {
  const client = await pool.connect();

  try {
    await client.query("begin");
    await client.query(
      "insert into invitation (person, team) values ($1, $2)",
      [to.id, team],
    );
    await notify.team.invited({ to, team }, { tx: client });
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");

    throw error;
  } finally {
    client.release();
  }
};
```

A pool as `tx` does not compile, because it may run every statement on another connection. And whatever is not in a transaction is refused when you send, such as a client on which nobody said `begin`.

Wait for every send before the transaction ends. If you commit or roll back while one is still running, for example after a timeout or because an `await` is missing, the send fails, nobody gets half of a message, and you can send it again.

Did somebody not get it? Ask `notify.team.invited.explain({ to })`: it says what became of each message on each channel.

## postgres.js and Drizzle

```ts
import { postgres } from "@priemskiyyy/pong-postgres";
import createSql from "postgres";

const sql = createSql(process.env.DATABASE_URL ?? "");

export const store = postgres({ sql });

// await sql.begin((tx) => notify.team.invited({ to, team }, { tx }));
```

```ts
import { postgres } from "@priemskiyyy/pong-postgres";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { pool } from "src/database";

const db = drizzle(pool);

export const store = postgres({ db, sql });

// await db.transaction((tx) => notify.team.invited({ to, team }, { tx }));
```

Both also take a transaction inside of another one. If you roll back only the inner one, only its notifications are gone. A send that is still running at that moment makes the outer one fail, too. `sql` and `db` themselves are refused as `tx`. Drizzle over `pg` needs the two listeners from above, because it listens to nothing itself.

Wait for every call. If your code forgets it and commits while a new time, `cancel()` or `seen()` is only half done, Postgres refuses the commit with "Await every call", and nothing of the transaction is written.

## Effect

An app with Effect 4 gives the store its `SqlClient`, and there is no `tx`: a send joins the transaction that it is in.

```ts
import { PgClient } from "@effect/sql-pg";
import { PongSql } from "@priemskiyyy/pong-postgres/effect";
import { Config, Layer } from "effect";

const Database = PgClient.layerConfig({ url: Config.Redacted("DATABASE_URL") });

export const Store = PongSql.layer({ history: "90d" }).pipe(
  Layer.provideMerge(Database),
);

export const migrate = PongSql.migrate;

// yield* sql.withTransaction(notify.team.invited({ to, team }));
```

It has to be the client that opens your transactions, so provide its layer once. A send in a transaction of another client is refused.

The rest is in the skill [use-with-effect](https://github.com/priemskiyyy/pong/blob/main/packages/core/skills/use-with-effect/SKILL.md). It was tested with `@effect/sql-pg` 4.2 on Postgres 14 to 18. Another database than Postgres is refused when the layer is built.

## How long it remembers

What a message said, who saw it and what became of it stays for 30 days after the last news about it. Then the workers delete it, a small portion at a time and once an hour. Its key stays twelve times as long, so almost a year, so that the same message is not sent twice. Preferences and links to leave stay for as long as the person does.

```ts
import { postgres } from "@priemskiyyy/pong-postgres";
import { pool } from "src/database";

export const store = postgres({ pool, history: "90d" });
```

What still waits is never deleted, however old it is. What is deleted is also gone from the inbox, seen or not.

## Good to know

- **Many people.** Send to up to 1,000 people in one call, and go through more of them page by page. Everybody in a transaction needs a lock in Postgres. 20,000 worked with 200 connections, and 30,000 failed with "out of shared memory".
- **Isolation.** Pong is made for `read committed`, which is what Postgres does if you say nothing. In a stricter transaction, Postgres can refuse the same notification from two sides with `40001` or `23505`. Nothing is sent twice, and you have to run your transaction again, as always there.
- **Deadlocks.** With one send in a transaction, Pong locks everything in the same order everywhere, so it causes none. With several sends it can happen, as with any rows that two transactions write in a different order. Then Postgres takes all of it back, and you run it again.
- **`at` with a time of day in a transaction**, so `{ next }` or `{ on, time }`. To know the zone of somebody, Pong calls your `people` while your transaction holds its connection. If `people` uses the same pool, that is a second one. When every connection of the pool waits like this, nobody goes on, so set `connectionTimeoutMillis`, or load the zone yourself and pass a `Date`.
- **PgBouncer.** Pong needs nothing that lives longer than a transaction, so `pool_mode = transaction` works. With Effect, `@effect/sql-pg` keeps prepared statements. If yours says `max_prepared_statements = 0`, give `PgClient` the option `prepare: false`, or sends fail with "prepared statement does not exist". It was tried with PgBouncer 1.22, also while servers were killed.
- **Workers.** Each needs a few connections of your pool. They ask for work several times a second, and nothing has to be set up besides the pool.
- **Your data.** What waits is the ids of people and entities, and whatever else you put into `data`. Right before a message leaves, its address and its content are written down as well, so that a second try sends exactly the same. They go when the outcome is known, except for what an inbox shows. A `secret`, and everything it stands in, is stored encrypted by the vault that you give to `secrets()`.

## How it was checked

Every law of Pong runs on Postgres, too. Besides that, a run kills, freezes and cuts off four servers again and again while they send to a provider over HTTP, and compares what was committed with what arrived. Another one puts 50,000 emails into the queue and measures how long a sign-in code takes. [How to run them](https://github.com/priemskiyyy/pong/blob/main/CONTRIBUTING.md).

Every mistake that does not compile, with the message you get: [contracts.messages.txt](https://github.com/priemskiyyy/pong/blob/main/packages/adapters/postgres/contracts.messages.txt).

## License

MIT
