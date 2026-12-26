import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Rehearsal } from "src/types/internal/Rehearsal";

/**
 * The mode in which nothing leaves the computer, made with `development()` from `@priemskiyyy/pong/development`.
 *
 * @example
 * ```ts
 * const mode: Development = development({ port: 4400 });
 * ```
 */
export type Development = {
  "~pong": {
    type: "development";
    rehearse: (app: AppImplementation) => Rehearsal;
  };
};
