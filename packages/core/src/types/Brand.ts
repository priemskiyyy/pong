declare const brand: unique symbol;

/**
 * A value that carries a name in its type, so a room's id is not taken for a message's id.
 *
 * @example
 * ```ts
 * type RoomId = Brand<string, "room">;
 * ```
 */
export type Brand<Value, Name extends string> = Value & { [brand]: Name };
