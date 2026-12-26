/**
 * What became of a change. If it failed, the screen shows again what the server knows.
 *
 * @example
 * ```ts
 * const saved: Saved = await change({ all: { push: false } });
 * ```
 */
export type Saved = { status: "saved" } | { status: "failed"; error: Error };
