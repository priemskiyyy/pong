import type { Effect } from "effect";
import type { Caller } from "src/effect/types/Caller";
import type { Store } from "src/types/Store";

/**
 * A store that knows the transaction that an Effect is in, for whoever writes another one than `PongSql`.
 *
 * @example
 * ```ts
 * const store: EffectStore = { open: () => memory(), outside: (effect) => effect };
 * ```
 */
export type EffectStore = {
  /** The store for one call. Whatever it asks its database goes through `run` of the caller, and so it joins their transaction. */
  open: (caller: Caller) => Store<never>;
  /** Runs this as if there were no transaction around it. A worker stays longer than any of them. */
  outside: <Value, Failure, Services>(
    effect: Effect.Effect<Value, Failure, Services>,
  ) => Effect.Effect<Value, Failure, Services>;
};
