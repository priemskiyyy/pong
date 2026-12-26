import type { Channel } from "src/types/Channel";

/** How fast it may be is the business of Pong. Here the clock stands still, so a pace would only hold everything back. */
export const withoutPace = (channel: Channel): Channel => ({
  "~pong": {
    type: "channel",
    implementation: {
      ...channel["~pong"].implementation,
      pace: { total: 0, address: 0 },
    },
  },
});
