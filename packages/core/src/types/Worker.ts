import type { PongError } from "src/utils/PongError";

/**
 * What sends. Without it, everything only waits. If the store does not answer at the start, `start()` says so and `run()` throws a `PongError`. Later on, a worker that stays tries again by itself.
 *
 * @example
 * ```ts
 * const running = await served.worker.start();
 *
 * if (running.status === "failed") {
 *   throw running.error;
 * }
 * ```
 */
export type Worker = {
  /** Without a process that stays: sends what is due now. Call it from a cron, or after a request. `next` says when it is needed again. */
  run: () => Promise<{ next: Date | null }>;
  start: () => Promise<
    | { status: "running"; stop: () => Promise<void> }
    | { status: "failed"; error: PongError }
  >;
};
