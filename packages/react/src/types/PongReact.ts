import type { Hint } from "@priemskiyyy/pong";
import type { InboxView } from "src/types/InboxView";
import type { KindOf } from "src/types/internal/KindOf";
import type { OpenApp } from "src/types/internal/OpenApp";
import type { TypesOf } from "src/types/internal/TypesOf";
import type { Settings } from "src/types/Settings";
import type { SettingsView } from "src/types/SettingsView";

/**
 * What `createPongReact()` returns, for one kind of person.
 *
 * @example
 * ```ts
 * const { useInbox, useSettings }: PongReact<typeof served, "user"> = createPongReact(options);
 * ```
 */
export type PongReact<App extends OpenApp, Who extends KindOf<App>> = {
  useInbox: () => InboxView;
  useSettings: "preferences" extends TypesOf<App>["unlocked"]
    ? () => SettingsView<Settings<App, Who>>
    : Hint<"Add preferences() to plugins to use useSettings">;
  /** Asks the server again, for whatever is on a screen right now. For the moment when a push arrives, or when the app on a phone comes back. */
  refresh: () => void;
  /** Somebody else has signed in, or nobody: forgets everything at once. */
  reset: () => void;
};
