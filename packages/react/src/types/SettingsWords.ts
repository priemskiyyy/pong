import type { KindOf } from "src/types/internal/KindOf";
import type { OpenApp } from "src/types/internal/OpenApp";
import type { WordsFor } from "src/types/internal/WordsFor";
import type { Settings } from "src/types/Settings";

/**
 * A title for every switch on a settings screen. A new notification on the server does not compile here until it has one.
 *
 * @example
 * ```ts
 * const WORDS = {
 *   all: { push: "Push", email: "Email" },
 *   each: { chat: { newMessage: "New messages" } },
 * } satisfies SettingsWords<typeof served, "user">;
 * ```
 */
export type SettingsWords<
  App extends OpenApp,
  Who extends KindOf<App>,
> = WordsFor<Settings<App, Who>>;
