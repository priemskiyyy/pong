import type { Saved } from "src/types/Saved";
import type { SettingsChange } from "src/types/SettingsChange";

/**
 * What `useSettings()` returns. A change is on the screen at once, and comes back if the server did not take it.
 *
 * @example
 * ```ts
 * const isReady = (view: SettingsView<Settings<typeof served, "user">>) => view.status === "ready";
 * ```
 */
export type SettingsView<Settings> =
  | { status: "loading" }
  | { status: "failed"; error: Error; retry: () => void }
  | {
      status: "ready";
      settings: Settings;
      change: (change: SettingsChange<Settings>) => Promise<Saved>;
    };
