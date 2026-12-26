import type { Context } from "effect";
import type { RunEffect } from "src/effect/types/RunEffect";

/**
 * Whoever called Pong, as a store gets to know them: `run` runs an Effect where they are, and `services` is everything around them, such as their transaction.
 *
 * @example
 * ```ts
 * const isInside = ({ services }: Caller) =>
 *   Option.isSome(Context.getOption(services, sql.transactionService));
 * ```
 */
export type Caller = {
  run: RunEffect;
  services: Context.Context<never>;
};
