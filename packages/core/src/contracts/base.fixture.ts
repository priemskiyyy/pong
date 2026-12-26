import { literal } from "src/contracts/literal.fixture";
import { memory } from "src/index";
import { channels } from "src/sample/channels";
import type { UserId } from "src/sample/ids/UserId";

/** The options of a Pong without its plugins. */
export const base = literal({
  store: memory(),
  channels,
  people: {
    user: async (ids: UserId[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "UTC",
        addresses: { push: [], email: null, sms: null, inbox: id },
      })),
  },
  mode: "live",
});
