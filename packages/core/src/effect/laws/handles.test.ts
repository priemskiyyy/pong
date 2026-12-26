import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { createHouse } from "src/effect/laws/house.fixture";
import { Missing } from "src/effect/laws/Missing.fixture";

const bob = { id: "bob" };
const ann = { id: "ann" };

describe("what hangs on a notification", () => {
  it.effect("the same data twice is one message", () => {
    const { Notify, layer, received } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;
      const send = notify.days.reminder({ to: bob, day: "Monday" });

      expect((yield* send).status).toBe("queued");
      expect((yield* send).status).toBe("duplicate");

      yield* Notify.runWorker;

      expect(received).toHaveLength(1);
    }).pipe(Effect.provide(layer));
  });

  it.effect("a code has no switch, and never goes to everybody", () => {
    const { Notify, layer } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;

      expect(Object.keys(notify.days.reminder)).toEqual([
        "seen",
        "cancel",
        "explain",
        "plan",
        "broadcast",
        "prefer",
      ]);
      expect(Object.keys(notify.door.code)).toEqual([
        "seen",
        "cancel",
        "explain",
        "plan",
      ]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("cancelled in time", () => {
    const { Notify, layer, received } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;

      yield* notify.days.reminder({ to: bob, day: "Monday" });

      yield* notify.days.reminder.cancel({ day: "Monday" });
      yield* Notify.runWorker;

      expect(received).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("a plan asks everybody, and sends nothing", () => {
    const { Notify, layer, received, asked } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;

      const plan = yield* notify.rooms.invited.plan({
        to: bob,
        room: { id: "design" },
      });

      expect(plan).toMatchObject({
        status: "queued",
        channels: { post: { outcome: { status: "submitted" } } },
      });
      expect(asked).toContain("access");

      yield* Notify.runWorker;

      expect(received).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("to everybody, page by page", () => {
    const { Notify, layer, received } = createHouse();
    const pages: ({ id: string } | null)[] = [];

    return Effect.gen(function* () {
      const notify = yield* Notify;

      for (const to of [ann, bob]) {
        yield* notify.news.offer.prefer({ to, channels: { post: true } });
      }

      const sent = yield* notify.news.offer.broadcast(
        { month: "May" },
        {
          audience: (after) =>
            Effect.sync(() => {
              pages.push(after);

              return [bob, ann].slice(pages.length === 1 ? 0 : 2);
            }),
          max: 10,
        },
      );

      yield* Notify.runWorker;

      expect(sent).toEqual({ status: "queued", people: { count: 2 } });
      expect(pages).toEqual([null, ann]);
      expect(new Set(received.map(({ address }) => address))).toEqual(
        new Set(["ann", "bob"]),
      );
    }).pipe(Effect.provide(layer));
  });

  it.effect("an audience fails with its own words", () => {
    const { Notify, layer } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;

      const failure = yield* notify.news.offer
        .broadcast(
          { month: "May" },
          {
            audience: () => Effect.fail(new Missing({ what: "audience" })),
            max: 10,
          },
        )
        .pipe(Effect.flip);

      expect(failure).toEqual(new Missing({ what: "audience" }));
    }).pipe(Effect.provide(layer));
  });

  it.effect("a broadcast that is tried again says what is wrong now", () => {
    const { Notify, layer } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;
      let isDown = true;

      const broadcast = notify.news.offer.broadcast(
        { month: "May" },
        {
          audience: () =>
            Effect.suspend(() => {
              if (isDown) {
                return Effect.fail(new Missing({ what: "audience" }));
              }

              return Effect.succeed([bob, ann]);
            }),
          max: 1,
        },
      );

      expect(yield* Effect.flip(broadcast)).toEqual(
        new Missing({ what: "audience" }),
      );

      isDown = false;

      expect(yield* Effect.flip(broadcast)).toMatchObject({
        _tag: "PongError",
        code: "AUDIENCE_TOO_LARGE",
      });
    }).pipe(Effect.provide(layer));
  });

  it.effect("an audience that was tried again is not blamed any more", () => {
    const { Notify, layer } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;
      let tries = 0;

      const audience = () =>
        Effect.suspend(() => {
          tries += 1;

          return Effect.fail(new Missing({ what: `${tries}` }));
        }).pipe(
          Effect.retry({ times: 2 }),
          Effect.catch(() => Effect.succeed([bob, ann])),
        );

      const failure = yield* notify.news.offer
        .broadcast({ month: "May" }, { audience, max: 1 })
        .pipe(Effect.flip);

      expect(failure).toMatchObject({
        _tag: "PongError",
        code: "AUDIENCE_TOO_LARGE",
      });
    }).pipe(Effect.provide(layer));
  });
});
