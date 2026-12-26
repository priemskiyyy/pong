import type { Channel } from "src/types/Channel";
import type { Confirmation } from "src/types/Confirmation";

type PushContent = { title: string; body: string; badge?: number };

type Receipts = {
  after: "15m";
  check: (
    messages: { id: string }[],
  ) => Promise<{ id: string; confirmation: Confirmation }[]>;
};

/** Written down by hand, because `channel()` cannot make one that only opens pages. */
export const push: Channel<
  { token: string },
  PushContent,
  "never",
  Receipts,
  "page"
> = {
  "~pong": {
    type: "channel",
    implementation: {
      content: ({ title, text }) => ({ title, body: text }),
      render: null,
      send: async () => {
        throw new Error("The sample app has no push provider");
      },
      isPrivate: false,
      isSilent: false,
      opensPage: true,
      isInbox: false,
      remembers: null,
      pace: { total: 0, address: 0 },
      batch: null,
      confirms: { after: 900_000, check: async () => [] },
    },
  },
};
