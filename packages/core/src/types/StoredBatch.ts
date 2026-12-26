import type { BatchLifecycle } from "src/types/internal/BatchLifecycle";

/**
 * Many deliveries in one request, with one key. What each of them says stays with the delivery. Every time is in milliseconds.
 *
 * @example
 * ```ts
 * const isOver = ({ lifecycle }: StoredBatch) => lifecycle.state === "answered";
 * ```
 */
export type StoredBatch = {
  id: string;
  /** When somebody last wrote it. */
  changed: number;
  lifecycle: BatchLifecycle;
};
