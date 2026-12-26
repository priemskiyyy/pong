import type { Rate } from "@priemskiyyy/pong";
import type { ExpoClient } from "src/types/internal/ExpoClient";

/**
 * What `expo()` needs. `client` is called when something is really sent, so that nobody needs an access token before that.
 *
 * @example
 * ```ts
 * const options: ExpoOptions = {
 *   client: () => new Expo(),
 * };
 * ```
 */
export type ExpoOptions = {
  client: () => ExpoClient;
  /** How many requests at most. Up to 100 pushes are one request, and Expo takes 600 pushes a second for each project. */
  rate?: Rate;
};
