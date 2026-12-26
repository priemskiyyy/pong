import type { OpenSettings } from "src/types/internal/OpenSettings";
import type { Seen } from "src/types/internal/Seen";
import type { SettingsChange } from "src/types/SettingsChange";

/** What the app wants to change for the person who holds the phone. */
export type Order =
  | ({ type: "seen" } & Seen)
  | ({ type: "prefer" } & SettingsChange<OpenSettings>);
