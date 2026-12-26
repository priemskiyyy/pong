import { Effect } from "effect";

/** What it needs, the types of the worker have asked for already. */
export const isEffect = (
  value: unknown,
): value is Effect.Effect<unknown, unknown> => Effect.isEffect(value);
