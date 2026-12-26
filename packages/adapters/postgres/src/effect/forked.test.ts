import { expect, it } from "@effect/vitest";
import type { PongFailure } from "@priemskiyyy/pong/effect";
import type { Context } from "effect";
import { Cause, Effect, Exit, Fiber, Layer } from "effect";
import { SqlClient } from "effect/sql";
import { createApp } from "src/effect/app.fixture";
import { createPausing } from "src/effect/pausing.fixture";
import { PongSql } from "src/effect/PongSql";
import { postgres } from "src/postgres";
import { countHalves } from "src/runs/countHalves";
import { createDatabase } from "src/testing/database.fixture";
import { afterAll, beforeAll, describe } from "vitest";

const database = await createDatabase();
const { pool, name } = database;

const FIRST = new Date("2030-01-01T09:00:00Z");
const SECOND = new Date("2030-01-02T09:00:00Z");
const hello = { to: { id: "bob" }, text: "hello" };

beforeAll(() => postgres({ pool }).migrate());
afterAll(() => database.end());

type Notify = Context.Service.Shape<ReturnType<typeof createApp>["Notify"]>;
type Note = Notify["app"]["note"];

/** An app that forks a call and forgets it. Its transaction ends right after each of the statements of that call, one after the other. */
const cutEverywhere = (
  call: (note: Note) => Effect.Effect<unknown, PongFailure>,
  after: object,
) => {
  const { layer: Sql, pauseAfter, reached, release } = createPausing(name);
  const { Notify } = createApp();

  const live = Notify.layer.pipe(
    Layer.provideMerge(PongSql.layer()),
    Layer.provideMerge(Sql),
  );

  /** Ends the transaction after so many statements. Says what the app heard then, and what the call said. */
  const cut = Effect.fn("cut")(function* (note: Note, which: number) {
    const sql = yield* SqlClient.SqlClient;
    const calls: Fiber.Fiber<unknown, PongFailure>[] = [];

    pauseAfter(which);

    const ended = yield* Effect.gen(function* () {
      const calling = yield* Effect.forkDetach(call(note));

      calls.push(calling);
      // It can be done before there were so many.
      yield* Effect.raceFirst(reached, Fiber.await(calling));
    }).pipe(sql.withTransaction, Effect.exit);

    yield* release;

    const [said] = yield* Effect.forEach(calls, Fiber.await);

    return { ended, isWritten: said !== undefined && Exit.isSuccess(said) };
  });

  return Effect.gen(function* () {
    const { note } = (yield* Notify).app;
    const refusals: string[] = [];

    for (let which = 1; ; which += 1) {
      yield* Effect.promise(() => database.empty());
      yield* note(hello, { at: FIRST });

      const { ended, isWritten } = yield* cut(note, which);
      const [found] = yield* note.explain(hello);
      const outcome = found?.channels.email.at(-1)?.outcome;
      const halves = yield* Effect.promise(() => countHalves(pool));

      expect({ which, halves }).toEqual({ which, halves: {} });

      if (Exit.isFailure(ended)) {
        refusals.push(Cause.pretty(ended.cause));
        expect(outcome).toEqual({ status: "pending", until: FIRST });
      }

      if (isWritten) {
        expect(outcome).toMatchObject(after);

        break;
      }
    }

    expect(refusals.join()).toContain("Await every call");
  }).pipe(Effect.provide(live));
};

describe("a call that somebody forks and forgets loses nothing of what waited", () => {
  it.live("a new time", () =>
    cutEverywhere((note) => note(hello, { at: SECOND }), {
      status: "pending",
      until: SECOND,
    }),
  );

  it.live("a cancel", () =>
    cutEverywhere((note) => note.cancel(hello), {
      status: "dropped",
      by: "cancelled",
    }),
  );

  it.live("a look at the screen", () =>
    cutEverywhere((note) => note.seen(hello), {
      status: "dropped",
      by: "seen",
    }),
  );
});
