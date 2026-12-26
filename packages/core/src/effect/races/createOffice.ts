import type { Cause } from "effect";
import { Effect, Exit, Layer, Scope } from "effect";
import * as Causes from "effect/Cause";
import { createApp } from "src/effect/races/createApp";
import { createStore } from "src/effect/races/createStore";
import { cutAfter } from "src/effect/races/cutAfter";
import { IDS } from "src/effect/races/IDS";
import { Post } from "src/effect/races/Post";
import { RolledBack } from "src/effect/races/RolledBack";
import type { Action } from "src/effect/races/types/Action";
import type { Order } from "src/effect/races/types/Order";
import type { Snapshot } from "src/effect/races/types/Snapshot";
import type { Thing } from "src/effect/races/types/Thing";
import { within } from "src/effect/races/within";
import { PongStore } from "src/effect/utils/PongStore";
import { assertUnreachable } from "src/engine/values/assertUnreachable";
import { MemoryDatabase } from "src/store/MemoryDatabase";

const BOB = { id: "bob" };

/** One process with the real Effect entry in it: whoever sends, a cron, a worker that stays, and a provider. */
export const createOffice = Effect.gen(function* () {
  const post = new Post();
  const database = new MemoryDatabase();
  const store = Layer.succeed(PongStore, createStore(database));
  const Notify = createApp(post);
  const live = Notify.layer.pipe(Layer.provide(store));
  const notify = yield* Effect.provide(Notify, live);
  const troubles: string[] = [];
  const orders: Order[] = [];
  let scope: Scope.Closeable | null = null;
  let worker: Snapshot["worker"] = "closed";
  let rounds = 0;
  let isOver = false;

  const hear = (cause: Cause.Cause<unknown>) =>
    Effect.sync(() => {
      if (!Causes.hasInterruptsOnly(cause)) {
        troubles.push(Causes.pretty(cause));
      }
    });

  /** Somebody else goes on with it, and the round does not wait. */
  const begin = <Failure>(effect: Effect.Effect<unknown, Failure>) =>
    Effect.forkDetach(Effect.catchCause(effect, hear));

  const send = (order: Order) =>
    Effect.map(notify.app.note({ to: BOB, id: order.id }), ({ status }) => {
      order.answer = status;
    });

  const place = ({
    id,
    ending,
    isForgotten,
    cut,
  }: Extract<Thing, { type: "order" }>) => {
    const order: Order = { id, isForgotten, state: "open", answer: "nothing" };

    orders.push(order);

    const work = Effect.gen(function* () {
      if (isForgotten) {
        // It fails if the transaction is over, and nobody hears of that.
        yield* Effect.forkDetach(Effect.exit(send(order)));
        yield* Effect.yieldNow;
      } else {
        yield* send(order);
      }

      if (ending === "roll back") {
        yield* Effect.fail(new RolledBack());
      }
    });

    return within(database, work, (state) => {
      order.state = state;
    }).pipe(
      Effect.catchTag("RolledBack", () => Effect.void),
      (placed) => cutAfter(placed, cut),
    );
  };

  const runRound = (cut: number | null) =>
    Effect.acquireUseRelease(
      Effect.sync(() => {
        rounds += 1;
      }),
      () => Effect.provide(Notify.runWorker, store),
      () =>
        Effect.sync(() => {
          rounds -= 1;
        }),
    ).pipe((round) => cutAfter(round, cut));

  const open = Effect.gen(function* () {
    if (worker !== "closed") {
      return;
    }

    const opened = yield* Scope.make();

    worker = "open";
    scope = opened;
    yield* Layer.buildWithScope(
      Notify.worker.pipe(Layer.provide(store)),
      opened,
    );
  });

  const close = Effect.gen(function* () {
    if (worker !== "open" || scope === null) {
      return;
    }

    worker = "closing";
    yield* Scope.close(scope, Exit.void);
    worker = "closed";
  });

  const start = (thing: Thing): Effect.Effect<unknown, unknown> => {
    if (thing.type === "order") {
      return place(thing);
    }

    if (thing.type === "work") {
      return runRound(thing.cut);
    }

    if (thing.type === "open") {
      return open;
    }

    if (thing.type === "close") {
      return close;
    }

    if (thing.type === "answer") {
      return Effect.sync(() => post.answer(thing.answer));
    }

    return assertUnreachable(thing);
  };

  /** Until nothing waits any more. */
  const finish = Effect.gen(function* () {
    post.rest();
    yield* close;

    for (;;) {
      const { next } = yield* Effect.provide(Notify.runWorker, store);

      if (next === null) {
        isOver = true;

        return;
      }

      yield* Effect.sleep(Math.max(next.getTime() - Date.now(), 1));
    }
  });

  const act = (action: Action) => {
    if (action.type === "round") {
      return Effect.asVoid(
        Effect.forEach(action.things, (thing) => begin(start(thing))),
      );
    }

    if (action.type === "rest") {
      return Effect.asVoid(begin(finish));
    }

    if (action.type === "pass") {
      // Only tear moves the clock.
      return Effect.void;
    }

    return assertUnreachable(action);
  };

  const observe = Effect.gen(function* () {
    const found: Snapshot["found"] = [];

    for (const id of IDS) {
      for (const { channels } of yield* notify.app.note.explain({
        to: BOB,
        id,
      })) {
        found.push({
          id,
          post: channels.post.at(-1)?.outcome.status ?? "missing",
          inbox: channels.inbox.at(-1)?.outcome.status ?? "missing",
        });
      }
    }

    return {
      now: Date.now(),
      isOver,
      worker,
      rounds,
      orders: structuredClone(orders),
      requests: structuredClone(post.requests),
      found,
      troubles,
    };
  });

  return { act, observe };
});
