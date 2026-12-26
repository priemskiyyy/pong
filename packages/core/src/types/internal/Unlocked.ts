import type { Vault } from "src/types/internal/Vault";

/** What a built-in plugin brings along for its unlock. */
export type Unlocked =
  | { type: "secrets"; vault: Vault }
  /** `url` is where the link to leave points. */
  | { type: "news"; url: string }
  | { type: "preferences" };
