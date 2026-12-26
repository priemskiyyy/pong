import type { Doubt } from "src/types/internal/Doubt";

/** What a provider said about one address. `doubt` means that nobody knows. Times are in milliseconds. */
export type Reply =
  | { status: "submitted"; id: string | null }
  | { status: "rejected"; reason: "refused" | "address-gone" | "unwanted" }
  | { status: "busy"; after: number | null }
  | { status: "doubt"; reason: Doubt };
