import type { Effect } from "effect";

/** A value, or an Effect of it, whatever that needs. */
export type Later<Value> = Value | Effect.Effect<Value, unknown, unknown>;
