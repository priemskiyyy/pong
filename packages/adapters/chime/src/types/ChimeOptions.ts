import type { ExpoOptions } from "@priemskiyyy/pong-expo";

/**
 * What `chime()` needs: the client of Expo, which carries the pushes.
 *
 * @example
 * ```ts
 * const options: ChimeOptions = {
 *   client: () => new Expo(),
 * };
 * ```
 */
export type ChimeOptions = ExpoOptions;
