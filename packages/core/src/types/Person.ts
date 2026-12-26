import type { InboxItem } from "src/types/InboxItem";
import type { Flat } from "src/types/internal/Flat";
import type { SwitchedIn } from "src/types/internal/SwitchedIn";
import type { SettingsOf } from "src/types/SettingsOf";

/**
 * Everything about one person: their switches, their inbox, and forgetting them.
 *
 * @example
 * ```ts
 * const me = served.person({ user: bob });
 * const { items, unseen } = await me.inbox({ max: 20 });
 * ```
 */
export type Person<Features, Channels, Who, Unlocked> = {
  /** `all` is the big switch for a channel, and `each` is one notification. Both have to be on. It holds only what this kind of person can switch: a channel that only brings them codes has no switch. */
  settings: () => Promise<{
    all: { [Name in SwitchedIn<SettingsOf<Features, Who>>]: boolean };
    each: Flat<SettingsOf<Features, Who>>;
  }>;
  /** The newest first. */
  inbox: (options?: { before?: { id: string }; max?: number }) => Promise<{
    items: InboxItem[];
    unseen: { count: number };
    more: boolean;
  }>;
  /** Read in the app: the red number goes down, and what still waits on other channels is dropped. `id` is the one of an item of `inbox()`. */
  seen: (which: "all" | { id: string }) => Promise<void>;
  /** The account is deleted: messages, history and preferences are gone. */
  forget: () => Promise<void>;
} & ("preferences" extends Unlocked
  ? {
      /** The big switch. For one notification: `notify.chat.newMessage.prefer`. */
      prefer: (channels: {
        [Name in keyof Channels]?: boolean;
      }) => Promise<void>;
    }
  : unknown);
