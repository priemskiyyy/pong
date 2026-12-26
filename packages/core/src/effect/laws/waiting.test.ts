import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import { createHouse } from "src/effect/laws/house.fixture";

const bob = { id: "bob" };

describe("the clock is the one of the fiber", () => {
  it.effect("an hour later is an hour of that clock", () => {
    const { Notify, layer, received, letters } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;

      yield* notify.days.reminder({ to: bob, day: "Monday" });

      expect(yield* Notify.runWorker).toEqual({ next: new Date(3_600_000) });
      expect(received).toHaveLength(1);

      yield* TestClock.adjust("59 minutes");
      yield* Notify.runWorker;

      expect(letters).toEqual([]);

      yield* TestClock.adjust("1 minute");
      yield* Notify.runWorker;

      expect(letters).toMatchObject([{ address: "bob at home" }]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("who has seen it gets no letter", () => {
    const { Notify, layer, received, letters } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;

      yield* notify.days.reminder({ to: bob, day: "Monday" });
      yield* Notify.runWorker;
      yield* notify.days.reminder.seen({ to: bob, day: "Monday" });
      yield* TestClock.adjust("1 hour");
      yield* Notify.runWorker;

      expect(received).toHaveLength(1);
      expect(letters).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("nine o'clock is nine o'clock where the person is", () => {
    const { Notify, layer, received, asked } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;

      yield* notify.days.reminder(
        { to: bob, day: "Monday" },
        { at: { next: "09:00" }, only: ["post"] },
      );

      expect(asked).toEqual(["people"]);

      // In Berlin it was one o'clock already.
      yield* TestClock.adjust("479 minutes");
      yield* Notify.runWorker;

      expect(received).toEqual([]);

      yield* TestClock.adjust("1 minute");
      yield* Notify.runWorker;

      expect(received).toHaveLength(1);
    }).pipe(Effect.provide(layer));
  });
});
