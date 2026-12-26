import type { Entity } from "src/types/Entity";
import type { EntityImplementation } from "src/types/internal/EntityImplementation";
import type { OutputOf } from "src/types/internal/OutputOf";
import type { StandardSchema } from "src/types/StandardSchema";

/**
 * Something with an id. Only the id is stored, and the rest is read again right before sending. Not found means that nothing is sent.
 *
 * @example
 * ```ts
 * export const room = entity({ id: RoomId, load: db.rooms });
 * ```
 */
export function entity<
  Id extends StandardSchema,
  Value extends { id: OutputOf<Id> },
>(options: {
  id: Id;
  load: (ids: OutputOf<Id>[]) => Promise<Value[]>;
}): Entity<OutputOf<Id>, Value>;

export function entity({ id, load }: EntityImplementation): Entity {
  return { "~pong": { type: "entity", implementation: { id, load } } };
}
