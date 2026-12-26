import { expect, it } from "@effect/vitest";
import { Effect, Exit, Fiber, Latch } from "effect";
import { runInside } from "src/effect/runInside";

it.live("whoever interrupts it goes on when it has ended, and not before", () =>
  Effect.gen(function* () {
    const started = yield* Latch.make();
    const seen: string[] = [];

    const inside = yield* Effect.forkChild(
      runInside(async ({ run }) => {
        const exit = await run(
          Effect.exit(started.open.pipe(Effect.andThen(Effect.never))),
        ).catch(() => "interrupted");

        seen.push(`${exit}`);
        // Such as the end of a transaction, which is one more way to the database.
        await Promise.allSettled([run(Effect.sleep("20 millis"))]);
        await new Promise((resolve) => setTimeout(resolve, 20));
        seen.push("ended");
      }),
    );

    yield* started.await;
    yield* Fiber.interrupt(inside);

    expect(seen).toEqual(["interrupted", "ended"]);
    expect(Exit.isSuccess(yield* Fiber.await(inside))).toBe(false);
  }),
);
