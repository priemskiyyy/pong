import { PgClient } from "@effect/sql-pg";
import { describe, expect, it } from "@effect/vitest";
import type { Plugin } from "@priemskiyyy/pong";
import { plugin, PongFailure } from "@priemskiyyy/pong/effect";
import { Cause, Data, Effect, Exit, Fiber, Latch, Layer, Scope } from "effect";
import { SqlClient, SqlError } from "effect/sql";
import { createApp } from "src/effect/app.fixture";
import { connect } from "src/effect/client.fixture";
import { PongSql } from "src/effect/PongSql";
import { hasCode } from "src/hasCode";
import { postgres } from "src/postgres";
import { createDatabase } from "src/testing/database.fixture";
import { pretend } from "src/testing/pretend.fixture";
import { afterAll, beforeAll, beforeEach, vi } from "vitest";

class ChangedMind extends Data.TaggedError("ChangedMind")<{ why: string }> {}

const database = await createDatabase();
const { pool, name } = database;

const Sql = connect(name);

/** An app whose notifications wait in the same database as everything else of it. */
const open = (sql = Sql, plugins: Plugin<"mine", never>[] = []) => {
  const app = createApp({ plugins });

  return {
    ...app,
    layer: app.Notify.layer.pipe(
      Layer.provideMerge(PongSql.layer()),
      Layer.provideMerge(sql),
    ),
  };
};

/** What a client for another database answers. */
const getElse = (options: { orElse: () => unknown }) => options.orElse();

const listTexts = Effect.promise(async () => {
  const { rows } = await pool.query<{ text: string }>(
    "select data ->> 'text' as text from pong.message order by data ->> 'text'",
  );

  return rows.map(({ text }) => text);
});

/** One of them without the other is a message that never arrives, or a delivery of nothing. */
const count = Effect.promise(async () => {
  const { rows } = await pool.query<{ messages: number; deliveries: number }>(
    `select
      (select count(*)::int from pong.message) as messages,
      (select count(*)::int from pong.delivery) as deliveries`,
  );

  return rows[0];
});

/** Until somebody waits for a lock that another one has. */
const waitForLock = Effect.promise(() =>
  vi.waitFor(
    async () => {
      const { rows } = await pool.query(
        `select from pg_stat_activity
        where datname = current_database() and wait_event_type = 'Lock'`,
      );

      expect(rows).toHaveLength(1);
    },
    { timeout: 5_000 },
  ),
);

beforeAll(() => postgres({ pool }).migrate());
beforeEach(() => database.empty());
afterAll(() => database.end());

describe("the transaction around a send", () => {
  it.live("committed means written, and the worker sends it", () => {
    const { Notify, send, layer, received } = open();

    return Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;

      yield* sql.withTransaction(send("hello"));

      expect(yield* listTexts).toEqual(["hello"]);

      yield* Notify.runWorker;

      expect(received).toMatchObject([{ content: { title: "hello" } }]);
    }).pipe(Effect.provide(layer));
  });

  it.live("a plugin that hears of a send is not in its transaction", () => {
    const written = vi.fn();

    const mine = plugin({
      name: "mine",
      after: ({ type }) =>
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;

          yield* sql`insert into heard (type) values (${type})`;
          written();
        }),
    });

    const { send, layer } = open(Sql, [mine]);

    return Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;

      yield* sql`create table if not exists heard (type text)`;

      yield* send("hello").pipe(
        // It is written while the transaction is still open.
        Effect.andThen(
          Effect.promise(() =>
            vi.waitFor(() => expect(written).toHaveBeenCalledOnce()),
          ),
        ),
        Effect.andThen(Effect.fail(new ChangedMind({ why: "no money" }))),
        sql.withTransaction,
        Effect.flip,
      );

      expect(yield* count).toEqual({ messages: 0, deliveries: 0 });
      expect(yield* sql`select type from heard`).toEqual([{ type: "queued" }]);

      yield* sql`drop table heard`;
    }).pipe(Effect.provide(layer));
  });

  it.live("rolled back means never sent", () => {
    const { Notify, send, layer, received } = open();

    return Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;

      const failure = yield* send("hello").pipe(
        Effect.andThen(Effect.fail(new ChangedMind({ why: "no money" }))),
        sql.withTransaction,
        Effect.flip,
      );

      expect(failure).toEqual(new ChangedMind({ why: "no money" }));
      expect(yield* count).toEqual({ messages: 0, deliveries: 0 });

      yield* Notify.runWorker;

      expect(received).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.live("a savepoint that is rolled back takes only its own message", () => {
    const { send, layer } = open();

    return Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;

      yield* Effect.gen(function* () {
        yield* send("outside");
        yield* send("inside").pipe(
          Effect.andThen(Effect.fail("no")),
          sql.withTransaction,
          Effect.ignore,
        );
      }).pipe(sql.withTransaction);

      expect(yield* listTexts).toEqual(["outside"]);
    }).pipe(Effect.provide(layer));
  });

  it.live(
    "several at once are fine, and none needs a connection of its own",
    () => {
      const { send, layer } = open(connect(name, 1));

      return Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;

        yield* Effect.all(["a", "b", "c"].map(send), {
          concurrency: "unbounded",
        }).pipe(sql.withTransaction);

        expect(yield* listTexts).toEqual(["a", "b", "c"]);
      }).pipe(Effect.provide(layer), Effect.timeout("5 seconds"));
    },
  );

  it.live("what is written there can be found before it is committed", () => {
    const { Notify, send, layer } = open(connect(name, 1));

    return Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const notify = yield* Notify;
      const which = { to: { id: "bob" }, text: "hello" };

      const found = yield* send("hello").pipe(
        Effect.andThen(notify.app.note.explain(which)),
        Effect.tap(() => notify.app.note.cancel(which)),
        sql.withTransaction,
      );

      expect(found).toHaveLength(1);
    }).pipe(Effect.provide(layer), Effect.timeout("5 seconds"));
  });

  it.live(
    "two of them that wait for each other: one fails at once, and the other one is written",
    () => {
      const { Notify, layer } = open();

      return Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const notify = yield* Notify;
        const isReady = { bob: yield* Latch.make(), ann: yield* Latch.make() };

        const sendBoth = (first: "bob" | "ann", second: "bob" | "ann") =>
          Effect.gen(function* () {
            yield* notify.app.note({ to: { id: first }, text: "hello" });
            yield* isReady[first].open;
            yield* isReady[second].await;
            yield* notify.app.note({ to: { id: second }, text: "hello" });
          }).pipe(sql.withTransaction, Effect.exit);

        const exits = yield* Effect.all(
          [sendBoth("bob", "ann"), sendBoth("ann", "bob")],
          { concurrency: "unbounded" },
        ).pipe(Effect.timeout("4 seconds"));

        const failures = exits.flatMap((exit) => {
          if (Exit.isSuccess(exit)) {
            return [];
          }

          return [Cause.squash(exit.cause)];
        });

        expect(failures).toMatchObject([
          { _tag: "PongError", code: "STORE_UNAVAILABLE" },
        ]);
        expect(failures[0]).toSatisfy((error: unknown) =>
          hasCode(error, ["40P01"]),
        );
        expect(yield* count).toEqual({ messages: 2, deliveries: 2 });
      }).pipe(Effect.provide(layer));
    },
  );
});

describe("when somebody is interrupted", () => {
  it.live(
    "nothing of a send is written, and the connection is free again",
    () => {
      const { send, layer } = open(connect(name, 1));

      return Effect.gen(function* () {
        const other = yield* Effect.promise(() => pool.connect());

        // Whoever sends the same has to wait until this one is done.
        yield* Effect.promise(async () => {
          await other.query("begin");
          await other.query("lock table pong.message");
        });

        const sending = yield* Effect.forkChild(send("hello"));

        yield* waitForLock;
        yield* Fiber.interrupt(sending);
        yield* Effect.promise(() => other.query("rollback"));
        other.release();

        expect(yield* count).toEqual({ messages: 0, deliveries: 0 });

        yield* send("next");

        expect(yield* listTexts).toEqual(["next"]);
      }).pipe(Effect.provide(layer), Effect.timeout("5 seconds"));
    },
  );

  it.live(
    "a send that nobody waited for writes nothing after a rollback",
    () => {
      const { send, layer } = open();

      return Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const other = yield* Effect.promise(() => pool.connect());

        yield* Effect.promise(async () => {
          await other.query("begin");
          await other.query("lock table pong.message");
        });

        const forked: Fiber.Fiber<unknown, unknown>[] = [];

        const failing = yield* Effect.gen(function* () {
          forked.push(yield* Effect.forkDetach(send("late")));
          yield* waitForLock;
          yield* Effect.promise(() => other.query("rollback"));

          return yield* Effect.fail("no");
        }).pipe(sql.withTransaction, Effect.exit);

        other.release();

        expect(Exit.isSuccess(failing)).toBe(false);

        const [late] = yield* Effect.forEach(forked, Fiber.await);

        expect(late !== undefined && Exit.isSuccess(late)).toBe(false);
        expect(yield* count).toEqual({ messages: 0, deliveries: 0 });
      }).pipe(Effect.provide(layer));
    },
  );
});

describe("the worker", () => {
  it.live("works outside of the transaction that it was built in", () => {
    const { Notify, send, layer, received } = open();

    return Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const scope = yield* Scope.make();

      yield* sql.withTransaction(Layer.buildWithScope(Notify.worker, scope));
      yield* send("hello");
      yield* Effect.promise(() =>
        vi.waitFor(() => expect(received).toHaveLength(1), { timeout: 5_000 }),
      );
      yield* Scope.close(scope, Exit.void);
    }).pipe(Effect.provide(layer));
  });

  it.live(
    "a round inside of a transaction sends only what is committed",
    () => {
      const { Notify, send, layer, received } = open();

      return Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;

        yield* send("hello").pipe(
          Effect.andThen(Notify.runWorker),
          sql.withTransaction,
        );

        expect(received).toEqual([]);

        yield* Notify.runWorker;

        expect(received).toHaveLength(1);
      }).pipe(Effect.provide(layer));
    },
  );

  it.live(
    "the app for the tools of the core works after the transaction in which somebody took it",
    () => {
      const { Notify, send, layer, received } = open();

      return Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const { worker } = yield* sql.withTransaction(Notify.served);

        yield* send("hello");
        yield* Effect.promise(() => worker.run());

        expect(received).toHaveLength(1);
      }).pipe(Effect.provide(layer));
    },
  );
});

describe("what can go wrong", () => {
  it.live("without tables, it says what to do", () => {
    const { send, layer } = open();

    return Effect.gen(function* () {
      yield* Effect.promise(() => pool.query("drop schema pong cascade"));

      const failure = yield* Effect.flip(send("hello"));

      expect(failure).toBeInstanceOf(PongFailure);
      expect(failure).toMatchObject({
        code: "INVALID_CONFIGURATION",
        message:
          "The tables of Pong are missing or too old. Run migrate() of your store before the app starts",
      });

      yield* PongSql.migrate;
      yield* send("hello");

      expect(yield* listTexts).toEqual(["hello"]);
    }).pipe(Effect.provide(layer));
  });

  it.live(
    "a database that is away is a failure with the reason of its driver",
    () => {
      const { send, layer } = open(
        PgClient.layer({
          host: "127.0.0.1",
          port: 1,
          username: "nobody",
          database: "nothing",
        }),
      );

      return Effect.gen(function* () {
        const failure = yield* Effect.flip(send("hello"));

        expect(failure).toMatchObject({
          _tag: "PongError",
          code: "STORE_UNAVAILABLE",
        });
        expect(
          failure instanceof PongFailure && SqlError.isSqlError(failure.cause),
        ).toBe(true);
      }).pipe(Effect.provide(layer));
    },
  );

  it.live("another database than Postgres is refused at the start", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;

      const other: SqlClient.SqlClient = Object.assign(
        sql.withoutTransforms(),
        { onDialectOrElse: pretend<typeof sql.onDialectOrElse>(getElse) },
      );

      const failure = yield* Layer.build(PongSql.layer()).pipe(
        Effect.provideService(SqlClient.SqlClient, other),
        Effect.scoped,
        Effect.flip,
      );

      expect(failure).toMatchObject({ code: "INVALID_CONFIGURATION" });
    }).pipe(Effect.provide(Sql)),
  );
});
