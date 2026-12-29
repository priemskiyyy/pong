import type { Denial } from "src/types/internal/Denial";

/**
 * What became of a message on one channel. `submitted` means that the provider took it, not that it arrived. `dropped` names what stopped it: one of ours, or one of your plugins. If `access` answered with a no of `@priemskiyyy/grant`, it stands in `decision`. `failed` with `complained` did arrive, and then they complained. With `unwanted` it did not, because they had told the provider before.
 *
 * @example
 * ```ts
 * const outcome: Outcome<"quietHours"> = { status: "dropped", by: "quietHours" };
 * ```
 */
export type Outcome<PluginName extends string = never> =
  | { status: "pending"; until: Date }
  | { status: "submitted"; id: string | null }
  | { status: "delivered"; id: string }
  | {
      status: "dropped";
      by:
        | "access"
        | "relevant"
        | "gone"
        | "expired"
        | "seen"
        | "cancelled"
        | PluginName;
    }
  | { status: "dropped"; by: "access"; decision: Denial }
  | { status: "skipped"; reason: "no-address" | "not-needed" | "not-live" }
  | {
      status: "failed";
      reason:
        | "refused"
        | "address-gone"
        | "unwanted"
        | "complained"
        | "threw"
        | "outdated";
    }
  | { status: "indeterminate"; reason: "timeout" | "crashed" };
