import type { Duration } from "src/types/Duration";
import type { Hint } from "src/types/Hint";
import type { Kind } from "src/types/Kind";

/**
 * When a channel goes: right away, only if another channel did not work, or after a while unless they saw it. A channel did not work if there is no address for it, if it was refused, or if the person switched it off. If nobody knows whether something arrived, or if it was not needed, nothing goes in its place.
 *
 * @example
 * ```ts
 * const when: When<"activity", "push"> = { after: "1h", unless: "seen" };
 * ```
 */
export type When<Kinds extends Kind, Other extends PropertyKey> =
  | "now"
  | {
      unless: [Other] extends [never]
        ? Hint<"unless needs another channel of the same notification">
        : Other;
      after?: undefined;
    }
  | {
      after: Kinds extends "urgent"
        ? Hint<'kind: "urgent" cannot wait'>
        : Duration;
      unless: "seen";
    };
