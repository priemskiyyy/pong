import type { Effect } from "effect";

/**
 * Runs an Effect where somebody called Pong: with their services, in their transaction, and no longer than their call.
 *
 * @example
 * ```ts
 * const read = (run: RunEffect) => run(sql`select 1`);
 * ```
 */
export type RunEffect = <Value, Failure>(
  effect: Effect.Effect<Value, Failure>,
) => Promise<Value>;
