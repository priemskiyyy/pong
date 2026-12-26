import { MemoryDatabase } from "src/store/MemoryDatabase";
import type { Store } from "src/types/Store";

/**
 * A store that forgets everything when the process ends. For tests, development and a first look.
 *
 * @example
 * ```ts
 * const pong = new Pong({ store: memory(), channels, people, plugins: [], mode: development() });
 * ```
 */
export function memory(): Store<{ memory: true }>;

export function memory(): Store<unknown> {
  const { transaction, join } = new MemoryDatabase();

  return { "~pong": { type: "store", transaction, join, history: null } };
}
