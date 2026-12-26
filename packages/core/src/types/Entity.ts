import type { EntityImplementation } from "src/types/internal/EntityImplementation";
/**
 * Something with an id, made with `entity()`. Only the id waits in the database, and the rest is loaded right before sending.
 *
 * @example
 * ```ts
 * const room: Entity<RoomId, Room> = entity({ id: RoomId, load: db.rooms });
 * ```
 */
export type Entity<Id = unknown, Value = unknown> = {
  "~pong": {
    type: "entity";
    types?: { id: Id; value: Value } | undefined;
    implementation: EntityImplementation;
  };
};
