import { describe, expect, it } from "@effect/vitest";
import {
  Cause,
  Context,
  Effect,
  Exit,
  Fiber,
  identity,
  Layer,
  Scope,
} from "effect";
import { TestClock } from "effect/testing";
import { development } from "src/development";
import { createHouse } from "src/effect/laws/house.fixture";
import { Missing } from "src/effect/laws/Missing.fixture";
import { plugin } from "src/effect/utils/plugin";
import { Pong } from "src/effect/utils/Pong";
import { PongStore } from "src/effect/utils/PongStore";
import { pretend } from "src/laws/pretend.fixture";
import { createSignal } from "src/laws/signal.fixture";
import { waitFor } from "src/laws/waitFor.fixture";
import { createTestPong } from "src/testing/createTestPong";
import type { Decision } from "src/types/Decision";
import { memory } from "src/utils/memory";
import { plugin as corePlugin } from "src/utils/plugin";
import { Pong as CorePong } from "src/utils/Pong";
import { PongError } from "src/utils/PongError";
import { preferences } from "src/utils/preferences";
import { afterEach, test, vi } from "vitest";

const bob = { id: "bob" };

/** Whether somebody is in a transaction. */
const IsInside = Context.Reference<boolean>("IsInside", {
  defaultValue: () => false,
});

/** Takes the transaction away, as a real store does. It does not say that there is none. */
function leave<Value, Failure, Services>(
  effect: Effect.Effect<Value, Failure, Services>,
): Effect.Effect<Value, Failure, Services>;

function leave(
  effect: Effect.Effect<unknown, unknown, unknown>,
): Effect.Effect<unknown, unknown, unknown> {
  return Effect.updateContext(effect, (services: Context.Context<unknown>) =>
    Context.omit(IsInside)(services),
  );
}

class Counter extends Context.Service<
  Counter,
  { count: (what: string) => Effect.Effect<void> }
>()("Counter") {}

class Flags extends Context.Service<
  Flags,
  { decide: (person: string) => Effect.Effect<Decision> }
>()("Flags") {}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** A store that does not answer. */
const Away = Layer.succeed(PongStore, {
  open: () => ({
    "~pong": {
      ...memory()["~pong"],
      transaction: () =>
        Promise.reject(
          new PongError({
            code: "STORE_UNAVAILABLE",
            message: "The store does not answer",
            cause: new Error("connection refused"),
          }),
        ),
    },
  }),
  outside: identity,
});

describe("the worker as a layer", () => {
  it.live("it delivers as long as its scope is open", () => {
    const { Notify, layer, received } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;
      const scope = yield* Scope.make();

      yield* Layer.buildWithScope(Notify.worker, scope);
      yield* notify.days.reminder({ to: bob, day: "Monday" });
      yield* Effect.promise(() =>
        waitFor(() => expect(received).toHaveLength(1)),
      );
      yield* Scope.close(scope, Exit.void);
      yield* notify.days.reminder({ to: bob, day: "Tuesday" });
      yield* Effect.sleep("500 millis");

      expect(received).toHaveLength(1);
    }).pipe(Effect.provide(layer));
  });

  it.live("closing waits for what is on its way", () => {
    const { Notify, layer, answers, received } = createHouse();
    const isAsked = createSignal();
    const mayAnswer = createSignal();

    answers.meanwhile = async () => {
      isAsked.give();
      await mayAnswer.given;
    };

    return Effect.gen(function* () {
      const notify = yield* Notify;
      const scope = yield* Scope.make();

      yield* Layer.buildWithScope(Notify.worker, scope);
      yield* notify.days.reminder({ to: bob, day: "Monday" });
      yield* Effect.promise(() => isAsked.given);

      const closing = yield* Effect.forkChild(Scope.close(scope, Exit.void));

      yield* Effect.sleep("50 millis");

      expect(closing.pollUnsafe()).toBeUndefined();

      mayAnswer.give();
      yield* Fiber.join(closing);

      const [found] = yield* notify.days.reminder.explain({
        to: bob,
        day: "Monday",
      });

      expect(received).toHaveLength(1);
      expect(found?.channels.post.at(-1)?.outcome.status).toBe("submitted");
    }).pipe(Effect.provide(layer));
  });

  it.effect("a store that is away is a failure that you can handle", () => {
    const { Notify, services } = createHouse();

    return Effect.gen(function* () {
      const failure = yield* Layer.launch(Notify.worker).pipe(
        Effect.provide(Layer.merge(Away, services)),
        Effect.flip,
      );

      expect(failure).toMatchObject({
        _tag: "PongError",
        code: "STORE_UNAVAILABLE",
      });
      expect(failure.cause).toEqual(new Error("connection refused"));
    });
  });

  it.effect("sending says the same", () => {
    const { Notify } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;

      const failure = yield* notify.days
        .reminder({ to: bob, day: "Monday" })
        .pipe(Effect.flip);

      expect(failure).toMatchObject({ code: "STORE_UNAVAILABLE" });
    }).pipe(Effect.provide(Notify.layer.pipe(Layer.provide(Away))));
  });

  it.effect("a rehearsal does not run in production", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", "production");

    const { Notify, services } = createHouse({ mode: development() });

    return Effect.gen(function* () {
      const failure = yield* Layer.launch(Notify.worker).pipe(
        Effect.provide(Layer.merge(PongStore.memory, services)),
        Effect.flip,
      );

      expect(failure).toMatchObject({
        code: "INVALID_CONFIGURATION",
        message: "development() does not run in production",
      });
    });
  });
});

describe("when a service does not do what it should", () => {
  it.effect("a failure is tried again, and says what it was", () => {
    const { Notify, layer, answers, received } = createHouse();

    const heard = vi.spyOn(console, "error").mockImplementation(() => {});

    answers.before = Effect.fail(new Missing({ what: "people" }));

    return Effect.gen(function* () {
      const notify = yield* Notify;

      yield* notify.days.reminder({ to: bob, day: "Monday" });

      const { next } = yield* Notify.runWorker;

      expect(received).toEqual([]);

      answers.before = Effect.void;
      yield* TestClock.setTime(next?.getTime() ?? 0);
      yield* Notify.runWorker;

      expect(received).toHaveLength(1);
      expect(heard.mock.calls).toEqual([
        ["pong: days.reminder on post threw", new Missing({ what: "people" })],
      ]);
    }).pipe(Effect.provide(layer));
  });

  it.effect(
    "an answer that never comes is interrupted, and tried again",
    () => {
      const { Notify, layer, received, answers } = createHouse();
      const isAsked = createSignal();
      let interrupted = 0;

      vi.spyOn(console, "error").mockImplementation(() => {});
      answers.before = Effect.sync(isAsked.give).pipe(
        Effect.andThen(Effect.never),
        Effect.onInterrupt(() =>
          Effect.sync(() => {
            interrupted += 1;
          }),
        ),
      );

      return Effect.gen(function* () {
        const notify = yield* Notify;

        yield* notify.days.reminder({ to: bob, day: "Monday" });

        const running = yield* Effect.forkChild(Notify.runWorker);

        yield* Effect.promise(() => isAsked.given);
        yield* TestClock.adjust("30 seconds");

        const { next } = yield* Fiber.join(running);

        expect(interrupted).toBe(1);
        expect(received).toEqual([]);
        expect(next).not.toBeNull();
      }).pipe(Effect.provide(layer));
    },
  );
});

/** Asks a service that never answers, and waits 30 seconds for it. */
const waitInVain = Effect.fn("waitInVain")(function* <Failure, Services>(
  { answers }: Pick<ReturnType<typeof createHouse>, "answers">,
  call: Effect.Effect<unknown, Failure, Services>,
) {
  const isAsked = createSignal();
  let interrupted = 0;

  answers.before = Effect.sync(isAsked.give).pipe(
    Effect.andThen(Effect.never),
    Effect.onInterrupt(() =>
      Effect.sync(() => {
        interrupted += 1;
      }),
    ),
  );

  const running = yield* Effect.forkChild(Effect.exit(call));

  yield* Effect.promise(() => isAsked.given);
  yield* TestClock.adjust("30 seconds");

  return { exit: yield* Fiber.join(running), interrupted };
});

describe("a call does not wait forever either", () => {
  it.effect("a plan says why nobody knows, and interrupts the question", () => {
    const house = createHouse();
    const { Notify, layer } = house;

    return Effect.gen(function* () {
      const { rooms } = yield* Notify;

      const { exit, interrupted } = yield* waitInVain(
        house,
        rooms.invited.plan({ to: bob, room: { id: "design" } }),
      );

      expect(Exit.isFailure(exit)).toBe(true);
      expect(interrupted).toBe(1);
    }).pipe(Effect.provide(layer));
  });

  it.effect("a provider that calls gets its answer", () => {
    const house = createHouse();
    const { Notify, layer } = house;

    vi.spyOn(console, "error").mockImplementation(() => {});

    return Effect.gen(function* () {
      const { days } = yield* Notify;

      yield* days.reminder({ to: bob, day: "Monday" });
      yield* Notify.runWorker;

      const { exit, interrupted } = yield* waitInVain(
        house,
        Notify.confirm.post({ id: "post-1" }, { status: "address-gone" }),
      );

      expect(Exit.isSuccess(exit)).toBe(true);
      expect(interrupted).toBe(1);
    }).pipe(Effect.provide(layer));
  });

  it.effect("a request whose body never ends can be given up", () => {
    const { Notify, layer } = createHouse();
    const isRead = createSignal();

    const init = {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: new ReadableStream({ pull: isRead.give }, { highWaterMark: 0 }),
      duplex: "half",
    };

    return Effect.gen(function* () {
      const answering = yield* Effect.forkChild(
        Notify.respond(new Request("https://acme.example/pong", init), {
          as: { user: bob },
        }),
      );

      yield* Effect.promise(() => isRead.given);
      yield* Fiber.interrupt(answering);

      const exit = yield* Fiber.await(answering);

      expect(Exit.hasInterrupts(exit)).toBe(true);
    }).pipe(Effect.provide(layer));
  });
});

describe("a plugin of the core", () => {
  it.effect("answers with an Effect that nobody runs, and hears of it", () => {
    const heard = vi.spyOn(console, "error").mockImplementation(() => {});

    const { Notify, layer, received } = createHouse({
      plugins: [corePlugin({ name: "mine", after: () => Effect.void })],
    });

    return Effect.gen(function* () {
      const { days } = yield* Notify;

      yield* days.reminder({ to: bob, day: "Monday" });
      yield* Notify.runWorker;

      expect(received).toHaveLength(1);
      expect(heard).toHaveBeenCalledWith(
        'pong: the plugin "mine" threw in after',
        new PongError({
          code: "INVALID_CONFIGURATION",
          message:
            "It answered with an Effect, and nobody runs that, because no type says what it needs. Take `plugin` of @priemskiyyy/pong/effect",
        }),
      );
    }).pipe(Effect.provide(layer));
  });
});

/** Counts what it hears, and lets something through or not. */
const startCounting = () => {
  const counted: string[] = [];
  let decision: Decision = { status: "go" };
  let before: Effect.Effect<void> = Effect.void;

  const mine = plugin({
    name: "mine",
    before: ({ to }) =>
      Effect.gen(function* () {
        const flags = yield* Flags;

        return yield* flags.decide(`${to.id}`);
      }),
    after: ({ type, to }) =>
      Effect.gen(function* () {
        const counter = yield* Counter;

        yield* before;
        yield* counter.count(`${type} ${to.who} ${to.id}`);
      }),
  });

  return {
    mine,
    counted,
    decide: (next: Decision) => {
      decision = next;
    },
    /** What the counter does first. */
    beforeCounting: (next: Effect.Effect<void>) => {
      before = next;
    },
    layer: Layer.mergeAll(
      Layer.succeed(Counter, {
        count: (what) =>
          Effect.sync(() => {
            counted.push(what);
          }),
      }),
      Layer.succeed(Flags, {
        decide: () => Effect.sync(() => decision),
      }),
    ),
  };
};

describe("a plugin of this entry", () => {
  it.effect("asks services, and hears about whoever sends as well", () => {
    const { mine, counted, layer: services } = startCounting();
    const { Notify, layer, received } = createHouse({ plugins: [mine] });

    return Effect.gen(function* () {
      const { days } = yield* Notify;

      yield* days.reminder({ to: bob, day: "Monday" });
      yield* Effect.promise(() =>
        waitFor(() => expect(counted).toEqual(["queued user bob"])),
      );
      yield* Notify.runWorker;

      expect(received).toHaveLength(1);
      expect(counted).toEqual(["queued user bob", "outcome user bob"]);

      yield* Notify.confirm.post({ id: "post-1" }, { status: "delivered" });

      expect(counted).toHaveLength(3);
    }).pipe(Effect.provide(Layer.provideMerge(layer, services)));
  });

  it.effect("what it decides counts", () => {
    const { mine, decide, layer: services } = startCounting();
    const { Notify, layer, received } = createHouse({ plugins: [mine] });

    return Effect.gen(function* () {
      const { days } = yield* Notify;

      decide({ status: "drop" });
      yield* days.reminder({ to: bob, day: "Monday" });
      yield* Notify.runWorker;

      expect(received).toHaveLength(0);

      const [found] = yield* days.reminder.explain({ to: bob, day: "Monday" });

      expect(found?.channels.post.at(-1)?.outcome).toEqual({
        status: "dropped",
        by: "mine",
      });

      const plan = yield* days.reminder.plan({ to: bob, day: "Tuesday" });

      expect(plan).toMatchObject({
        channels: { post: { outcome: { status: "dropped", by: "mine" } } },
      });
    }).pipe(Effect.provide(Layer.provideMerge(layer, services)));
  });

  it.effect(
    "it is in no transaction: not in that of the sender, and not in one around the layer",
    () => {
      const seen: boolean[] = [];

      const mine = plugin({
        name: "mine",
        after: () =>
          Effect.map(IsInside, (isInside) => {
            seen.push(isInside);
          }),
      });

      const { Notify, services } = createHouse({ plugins: [mine] });
      const store = memory();

      const layer = Notify.layer.pipe(
        Layer.provideMerge(
          Layer.succeed(PongStore, {
            open: () => store,
            outside: leave,
          }),
        ),
        Layer.provideMerge(services),
      );

      return Effect.gen(function* () {
        const context = yield* Effect.provideService(
          Layer.build(layer),
          IsInside,
          true,
        );

        const { days } = Context.get(context, Notify);

        yield* days
          .reminder({ to: bob, day: "Monday" })
          .pipe(Effect.provideService(IsInside, true));
        yield* days.reminder({ to: bob, day: "Tuesday" });
        yield* Effect.promise(() =>
          waitFor(() => expect(seen).toEqual([false, false])),
        );
      });
    },
  );

  it.effect("whoever sends does not need what it needs", () => {
    const { mine, counted, layer: around } = startCounting();
    const { Notify, services } = createHouse({ plugins: [mine] });

    const layer = Notify.layer.pipe(
      Layer.provide(PongStore.memory),
      Layer.provide(services),
      Layer.provide(around),
    );

    return Effect.gen(function* () {
      const { days } = yield* Notify;

      yield* days.reminder({ to: bob, day: "Monday" });
      yield* Effect.promise(() =>
        waitFor(() => expect(counted).toEqual(["queued user bob"])),
      );
    }).pipe(Effect.provide(layer));
  });

  it.effect("it cannot decide: a plan says which plugin that was", () => {
    const failing = plugin({
      name: "mine",
      before: () => Effect.fail(new Missing({ what: "the flags" })),
    });

    const { Notify, layer } = createHouse({ plugins: [failing] });

    return Effect.gen(function* () {
      const { days } = yield* Notify;

      const cause = yield* days.reminder
        .plan({ to: bob, day: "Monday" })
        .pipe(Effect.sandbox, Effect.flip);

      expect(Cause.pretty(cause)).toContain('the plugin "mine" threw');
    }).pipe(Effect.provide(layer));
  });

  it.live("whoever sent is interrupted: it still counts what it heard", () => {
    const { mine, counted, beforeCounting, layer: services } = startCounting();
    const { Notify, layer } = createHouse({ plugins: [mine] });
    const isAsked = createSignal();
    const mayGoOn = createSignal();

    beforeCounting(
      Effect.promise(async () => {
        isAsked.give();
        await mayGoOn.given;
      }),
    );

    return Effect.gen(function* () {
      const { days } = yield* Notify;

      const sending = yield* Effect.forkChild(
        days
          .reminder({ to: bob, day: "Monday" })
          .pipe(Effect.andThen(Effect.never)),
      );

      yield* Effect.promise(() => isAsked.given);
      yield* Fiber.interrupt(sending);
      mayGoOn.give();
      yield* Effect.promise(() =>
        waitFor(() => expect(counted).toEqual(["queued user bob"])),
      );
    }).pipe(Effect.provide(Layer.provideMerge(layer, services)));
  });

  it.effect("it never ends: it is interrupted, and the worker goes on", () => {
    const heard = vi.spyOn(console, "error").mockImplementation(() => {});
    const { mine, beforeCounting, layer: services } = startCounting();
    const { Notify, layer, received } = createHouse({ plugins: [mine] });
    let isInterrupted = false;

    beforeCounting(
      Effect.never.pipe(
        Effect.onInterrupt(() =>
          Effect.sync(() => {
            isInterrupted = true;
          }),
        ),
      ),
    );

    return Effect.gen(function* () {
      const { days } = yield* Notify;

      yield* days.reminder({ to: bob, day: "Monday" });

      const working = yield* Effect.forkChild(Notify.runWorker);

      yield* Effect.promise(() =>
        waitFor(() => expect(received).toHaveLength(1)),
      );
      yield* TestClock.adjust("31 seconds");
      yield* Fiber.join(working);

      expect(isInterrupted).toBe(true);
      expect(heard).toHaveBeenCalled();
    }).pipe(Effect.provide(Layer.provideMerge(layer, services)));
  });

  test("in a Pong of the core, nobody would run it: it is refused at once", () => {
    const { mine } = startCounting();

    const create = () =>
      new CorePong({
        store: memory(),
        channels: {},
        people: {},
        plugins: pretend<never>([mine]),
        mode: "live",
      });

    expect(create).toThrow(
      'The plugin "mine" answers with an Effect. Take Pong from @priemskiyyy/pong/effect',
    );
  });

  it.effect("it works in a test world, too", () => {
    const { mine, counted, layer: services } = startCounting();
    const { Notify, layer } = createHouse({ plugins: [mine] });

    return Effect.gen(function* () {
      const served = yield* Notify.served;

      const { notify, advance } = createTestPong(served, {
        now: new Date("2026-01-05T12:00:00Z"),
        people: {
          user: [
            {
              id: "bob",
              name: "Bob",
              locale: "en",
              zone: "UTC",
              addresses: { post: "bob", letter: "bob", inbox: "bob" },
              gone: () => Effect.void,
            },
          ],
        },
      });

      yield* Effect.promise(async () => {
        await notify.days.reminder({ to: bob, day: "Monday" }, { tx: "none" });
        await advance("1m");
      });

      expect(counted).toEqual(["queued user bob", "outcome user bob"]);
    }).pipe(Effect.provide(Layer.provideMerge(layer, services)));
  });
});

describe("when the caller is interrupted", () => {
  it.effect("whoever was asked is interrupted, and nothing is written", () => {
    const { Notify, layer, received, answers } = createHouse();
    const isAsked = createSignal();
    const events: string[] = [];

    answers.before = Effect.sync(isAsked.give).pipe(
      Effect.andThen(Effect.never),
      Effect.onInterrupt(() => Effect.sync(() => events.push("interrupted"))),
    );

    return Effect.gen(function* () {
      const notify = yield* Notify;

      const sending = yield* Effect.forkChild(
        notify.days.reminder(
          { to: bob, day: "Monday" },
          { at: { next: "09:00" } },
        ),
      );

      yield* Effect.promise(() => isAsked.given);
      yield* Fiber.interrupt(sending);
      events.push("over");

      expect(events).toEqual(["interrupted", "over"]);

      answers.before = Effect.void;
      yield* TestClock.adjust("1 day");
      yield* Notify.runWorker;

      expect(received).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.effect(
    "a round of the worker ends what is on its way, and takes nothing new",
    () => {
      const { Notify, layer, answers, received } = createHouse();
      const isAsked = createSignal();
      const mayAnswer = createSignal();

      answers.meanwhile = async () => {
        isAsked.give();
        await mayAnswer.given;
      };

      return Effect.gen(function* () {
        const notify = yield* Notify;

        yield* notify.days.reminder({ to: bob, day: "Monday" });

        const running = yield* Effect.forkChild(Notify.runWorker);

        yield* Effect.promise(() => isAsked.given);

        const stopping = yield* Effect.forkChild(Fiber.interrupt(running));

        yield* notify.days.reminder({ to: { id: "ann" }, day: "Monday" });
        mayAnswer.give();
        yield* Fiber.join(stopping);

        const [found] = yield* notify.days.reminder.explain({
          to: bob,
          day: "Monday",
        });

        expect(received).toHaveLength(1);
        expect(found?.channels.post.at(-1)?.outcome.status).toBe("submitted");
      }).pipe(Effect.provide(layer));
    },
  );
});

describe("a mistake in the app", () => {
  it.effect(
    "is a failure of the layer, and not a crash while a file is read",
    () => {
      const pong = new Pong({
        channels: {},
        people: {},
        plugins: [preferences(), preferences()],
        mode: "live",
      });

      class Broken extends pong.Service<Broken>()("Broken", {}) {}

      return Effect.gen(function* () {
        const failure = yield* Layer.build(Broken.layer).pipe(
          Effect.provide(PongStore.memory),
          Effect.flip,
        );

        expect(failure).toMatchObject({
          _tag: "PongError",
          code: "INVALID_CONFIGURATION",
        });
      });
    },
  );
});
