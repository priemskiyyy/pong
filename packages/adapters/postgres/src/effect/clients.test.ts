import { expect, it } from "@effect/vitest";
import { PongFailure } from "@priemskiyyy/pong/effect";
import { Context, Effect, Exit, Layer } from "effect";
import { SqlClient } from "effect/sql";
import { createApp } from "src/effect/app.fixture";
import { connect } from "src/effect/client.fixture";
import { PongSql } from "src/effect/PongSql";
import { postgres } from "src/postgres";
import { createDatabase } from "src/testing/database.fixture";
import { afterAll, beforeAll, beforeEach, describe } from "vitest";

const database = await createDatabase();
const { pool, name } = database;

/** The database of the app has a client of its own, and Pong was given another one. */
class Orders extends Context.Service<Orders, SqlClient.SqlClient>()("Orders") {}

const open = () => {
  const app = createApp();

  const orders = Layer.effect(Orders, SqlClient.SqlClient).pipe(
    Layer.provide(connect(name)),
  );

  return {
    ...app,
    layer: app.Notify.layer.pipe(
      Layer.provideMerge(PongSql.layer()),
      Layer.provideMerge(connect(name)),
      Layer.provideMerge(orders),
    ),
  };
};

beforeAll(() => postgres({ pool }).migrate());
beforeEach(() => database.empty());
afterAll(() => database.end());

describe("a transaction of another client than the one of Pong", () => {
  it.live(
    "a send in it is refused, because a rollback would not take it back",
    () => {
      const { Notify, send, layer, received } = open();

      return Effect.gen(function* () {
        const orders = yield* Orders;

        const failure = yield* send("hello").pipe(
          orders.withTransaction,
          Effect.flip,
        );

        yield* Notify.runWorker;

        expect(received).toEqual([]);
        expect(failure).toBeInstanceOf(PongFailure);
        expect(failure).toMatchObject({ code: "INVALID_CONFIGURATION" });
        expect(failure.message).toContain("another SqlClient");
      }).pipe(Effect.provide(layer));
    },
  );

  it.live("inside of one of both, the one of Pong counts", () => {
    const { Notify, send, layer, received } = open();

    return Effect.gen(function* () {
      const orders = yield* Orders;
      const sql = yield* SqlClient.SqlClient;

      const exit = yield* send("never").pipe(
        Effect.andThen(Effect.fail("no money")),
        sql.withTransaction,
        orders.withTransaction,
        Effect.exit,
      );

      yield* send("hello").pipe(sql.withTransaction, orders.withTransaction);
      yield* Notify.runWorker;

      expect(Exit.isSuccess(exit)).toBe(false);
      expect(received.map(({ content }) => content.title)).toEqual(["hello"]);
    }).pipe(Effect.provide(layer));
  });

  it.live(
    "whoever leaves it can send, and a worker has nothing to do with it",
    () => {
      const { Notify, send, layer, received } = open();

      return Effect.gen(function* () {
        const orders = yield* Orders;
        const sending = send("hello");

        yield* Effect.updateContext(
          sending,
          (services: Context.Context<Effect.Services<typeof sending>>) =>
            Context.omit(orders.transactionService)(services),
        ).pipe(Effect.andThen(Notify.runWorker), orders.withTransaction);

        expect(received).toHaveLength(1);
      }).pipe(Effect.provide(layer));
    },
  );
});
