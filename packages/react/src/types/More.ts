/**
 * The older part of an inbox.
 *
 * @example
 * ```tsx
 * more.status === "ready" ? <button onClick={more.load}>Older</button> : null;
 * ```
 */
export type More =
  | { status: "none" }
  | { status: "ready"; load: () => void }
  | { status: "loading" }
  | { status: "failed"; error: Error; retry: () => void };
