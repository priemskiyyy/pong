import type { Effect } from "effect";
import { adoptSchema } from "src/effect/schemas/adoptSchema";
import type { Needs } from "src/effect/types/internal/Needs";
import type { Entity } from "src/types/Entity";
import type { EffectSchema } from "src/types/internal/EffectSchema";
import type { OutputOf } from "src/types/internal/OutputOf";
import type { StandardSchema } from "src/types/StandardSchema";

/**
 * The same as `entity()` of the core, but `load` is an Effect, and what it needs shows up in the type of the worker.
 *
 * @example
 * ```ts
 * const room = entity({ id: RoomId, load: (ids) => Rooms.use((rooms) => rooms.find(ids)) });
 * ```
 */
export function entity<
  Id extends EffectSchema | StandardSchema,
  Value extends { id: OutputOf<Id> },
  Services,
>(options: {
  id: Id;
  load: (ids: OutputOf<Id>[]) => Effect.Effect<Value[], unknown, Services>;
}): Entity<OutputOf<Id>, Value> & Needs<Services>;

export function entity({
  id,
  load,
}: {
  id: unknown;
  load: (ids: unknown[]) => unknown;
}): Entity & Needs {
  return {
    "~needs": {},
    "~pong": {
      type: "entity",
      implementation: { id: adoptSchema("id", id), load },
    },
  };
}
