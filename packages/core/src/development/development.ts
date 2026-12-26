import { createRehearsal } from "src/development/createRehearsal";
import type { Development } from "src/types/Development";

/**
 * For your own computer: no provider is called and no key is needed. Once the worker has started, `http://localhost:4400` shows what would have been sent, what waits, and why something was stopped. Refuses to start in production.
 *
 * @example
 * ```ts
 * mode: process.env.NODE_ENV === "production" ? "live" : development()
 * ```
 */
export const development = ({
  port = 4400,
}: { port?: number } = {}): Development => ({
  "~pong": {
    type: "development",
    rehearse: (app) => createRehearsal(app, { port }),
  },
});
