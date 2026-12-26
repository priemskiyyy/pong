import type { Json } from "src/types/internal/Json";

/**
 * A page as it leaves for the phone: its name in `pages()`, and only the data that its schema takes.
 *
 * @example
 * ```ts
 * const opened: Opened = { type: "room", data: { id: "r1" } };
 * ```
 */
export type Opened = { type: string; data: Json };
