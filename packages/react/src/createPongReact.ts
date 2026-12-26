import { useSyncExternalStore } from "react";
import { Inbox } from "src/remote/Inbox";
import { Session } from "src/remote/Session";
import { SettingsRemote } from "src/remote/SettingsRemote";
import type { InboxView } from "src/types/InboxView";
import type { KindOf } from "src/types/internal/KindOf";
import type { OpenApp } from "src/types/internal/OpenApp";
import type { OpenSettings } from "src/types/internal/OpenSettings";
import type { PongReact } from "src/types/PongReact";
import type { PongReactOptions } from "src/types/PongReactOptions";
import type { SettingsView } from "src/types/SettingsView";

const LOADING: { status: "loading" } = { status: "loading" };
const getNothing = () => LOADING;

type OpenPongReact = {
  useInbox: () => InboxView;
  useSettings: () => SettingsView<OpenSettings>;
  refresh: () => void;
  reset: () => void;
};

/**
 * The hooks for one kind of person. Which notifications there are, only the types of the server know, so nothing of the server ends up in the app.
 *
 * @example
 * ```ts
 * import type { served } from "src/server";
 *
 * export const { useInbox, useSettings, refresh, reset } = createPongReact<typeof served, "user">({
 *   url: "/pong",
 *   open: navigate,
 * });
 * ```
 */
export function createPongReact<App extends OpenApp, Who extends KindOf<App>>(
  options: PongReactOptions,
): PongReact<App, Who>;

export function createPongReact(options: PongReactOptions): OpenPongReact {
  const session = new Session(options);
  const inbox = new Inbox(session, options.open);
  const settings = new SettingsRemote(session);

  return {
    useInbox: () =>
      useSyncExternalStore(inbox.subscribe, inbox.getView, getNothing),
    useSettings: () =>
      useSyncExternalStore(settings.subscribe, settings.getView, getNothing),
    refresh: () => {
      inbox.refresh();
      settings.refresh();
    },
    reset: session.reset,
  };
}
