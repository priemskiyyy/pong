import type { Development } from "src/types/Development";
import type { ChannelImplementation } from "src/types/internal/ChannelImplementation";
import type { Known } from "src/types/internal/Known";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { PluginImplementation } from "src/types/internal/PluginImplementation";
import type { Settle } from "src/types/internal/Settle";

/** An app as the engine sees it: everything that `new Pong()` and `serve()` were given. */
export type AppImplementation = {
  channels: Map<string, ChannelImplementation>;
  people: Map<string, (ids: unknown[]) => unknown>;
  plugins: ({ name: string } & PluginImplementation)[];
  /** The only people who get something, or `null` for everybody. */
  only: string[] | null;
  /** With one, nothing leaves the computer. */
  development: Development | null;
  /** By name, such as `"chat.newMessage"`. */
  notifications: Map<string, NotificationImplementation>;
  /** The old names of what was renamed, each with its name today. */
  renamed: Map<string, string>;
  /** What this app can send, for each channel. */
  known: Known[];
  /** Every answer of the app goes through here. */
  settle: Settle;
  /** What a plugin answers while it watches goes through here. */
  listen: Settle;
};
