import type { InboxEntry } from "src/types/InboxEntry";
import type { More } from "src/types/More";

/**
 * What `useInbox()` returns. `unseen.clear` marks everything as seen that this person could see, and not what came in the meantime.
 *
 * @example
 * ```ts
 * const count = (inbox: InboxView) => (inbox.status === "ready" ? inbox.unseen.count : 0);
 * ```
 */
export type InboxView =
  | { status: "loading" }
  | { status: "failed"; error: Error; retry: () => void }
  | {
      status: "ready";
      items: InboxEntry[];
      unseen: { count: number; clear: () => void };
      more: More;
    };
