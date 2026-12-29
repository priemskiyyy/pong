import { describe, expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { development } from "src/development";
import { createHouse } from "src/effect/laws/house.fixture";
import { PongStore } from "src/effect/utils/PongStore";
import { findPort, press, readOutbox } from "src/laws/page.fixture";
import { waitFor } from "src/laws/waitFor.fixture";
import { createTestPong } from "src/testing/createTestPong";
import { afterEach, vi } from "vitest";

const bob = { id: "bob" };
const room = { id: "design" };
const DAY = 86_400_000;

afterEach(() => {
  vi.restoreAllMocks();
});

/** The same as in the core. */
const toUser = (id: string) => ({
  id,
  name: id.toUpperCase(),
  locale: "en",
  zone: "UTC",
  addresses: { post: id, letter: id, inbox: id },
  gone: () => Effect.void,
});

describe("the same app for the tools of the core", () => {
  it.effect("createTestPong holds the clock, and your services answer", () => {
    const { Notify, layer, received, asked } = createHouse();

    return Effect.gen(function* () {
      const served = yield* Notify.served;

      const world = createTestPong(served, {
        now: new Date("2026-05-01T12:00:00.000Z"),
        people: { user: [toUser("bob")] },
      });

      yield* Effect.promise(async () => {
        await world.notify.rooms.invited({ to: bob, room }, { tx: "none" });
        await world.advance("1m");
      });

      expect(world.outbox.post).toMatchObject([
        { address: "bob", content: { title: "Hello BOB, Design" } },
      ]);
      expect(asked).toEqual(["rooms", "access", "relevant", "words"]);
      expect(received).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.live(
    "in a rehearsal, whoever sends and the worker have the same page",
    () => {
      return Effect.gen(function* () {
        const port = yield* Effect.promise(findPort);

        const { Notify, services, received } = createHouse({
          mode: development({ port }),
        });

        vi.spyOn(console, "info").mockImplementation(() => {});

        yield* Effect.gen(function* () {
          const notify = yield* Notify;

          yield* notify.rooms.invited({ to: bob, room });
          yield* Effect.promise(() =>
            waitFor(async () => {
              const { sent } = await readOutbox(port);

              expect(sent).toMatchObject([{ notification: "rooms.invited" }]);
            }),
          );

          // Somebody presses the button of the page, which belongs to the worker.
          const before = Date.now();

          yield* Effect.promise(() => press(port, "/skip", "by=1d"));

          const planned = yield* notify.days.reminder.plan({
            to: bob,
            day: "Monday",
          });

          expect(planned).toMatchObject({ status: "queued" });

          if (planned.status === "queued") {
            expect(planned.channels.post?.at.getTime()).toBeGreaterThanOrEqual(
              before + DAY,
            );
          }
        }).pipe(
          Effect.provide(
            Layer.merge(Notify.layer, Notify.worker).pipe(
              Layer.provideMerge(Layer.merge(PongStore.memory, services)),
            ),
          ),
        );

        expect(received).toEqual([]);
      });
    },
  );
});
