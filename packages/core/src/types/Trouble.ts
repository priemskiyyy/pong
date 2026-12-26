/**
 * What a channel of the test world does next instead of working.
 *
 * @example
 * ```ts
 * world.next.push("timeout");
 * ```
 */
export type Trouble =
  | "refused"
  | "address-gone"
  | "unwanted"
  | "busy"
  | "timeout"
  | "crash-after-submit";
