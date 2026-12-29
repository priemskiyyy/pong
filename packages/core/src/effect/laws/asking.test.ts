import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { createHouse } from "src/effect/laws/house.fixture";

const bob = { id: "bob" };
const room = { id: "design" };

describe("whoever is asked can answer with an Effect", () => {
  it.effect("everybody is asked, and the words are theirs", () => {
    const { Notify, layer, received, asked } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;
      const queued = yield* notify.rooms.invited({ to: bob, room });

      expect(queued.status).toBe("queued");
      expect(asked).toEqual([]);

      yield* Notify.runWorker;

      expect(received).toMatchObject([
        { address: "bob", content: { title: "Hello Bob, Design" } },
      ]);
      expect(asked).toEqual(["people", "rooms", "access", "relevant", "words"]);
    }).pipe(Effect.provide(layer));
  });

  it.effect.each([
    { by: "access", change: { mayRead: false } },
    { by: "relevant", change: { isOpen: false } },
    { by: "gone", change: { rooms: [] } },
    { by: "gone", change: { people: [] } },
  ])("no from $change means that nothing goes, by $by", ({ by, change }) => {
    const { Notify, layer, received, answers } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;

      yield* notify.rooms.invited({ to: bob, room });
      Object.assign(answers, change);
      yield* Notify.runWorker;

      const [explained] = yield* notify.rooms.invited.explain({
        to: bob,
        room,
      });

      expect(received).toEqual([]);
      expect(explained?.channels.post.at(-1)?.outcome).toEqual({
        status: "dropped",
        by,
      });
    }).pipe(Effect.provide(layer));
  });

  it.effect("access can answer with a decision, and explain has it", () => {
    const { Notify, layer, received, answers } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;

      yield* notify.rooms.invited({ to: bob, room });
      answers.mayRead = { status: "no", because: "never", rule: "closed" };
      yield* Notify.runWorker;

      const [explained] = yield* notify.rooms.invited.explain({
        to: bob,
        room,
      });

      expect(received).toEqual([]);
      expect(explained?.channels.post.at(-1)?.outcome).toEqual({
        status: "dropped",
        by: "access",
        decision: { status: "no", because: "never", rule: "closed" },
      });
    }).pipe(Effect.provide(layer));
  });
});
