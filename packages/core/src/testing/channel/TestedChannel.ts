import type { ChannelHarness } from "src/testing/channel/ChannelHarness";
import type { startChannel } from "src/testing/channel/startChannel";
import type { ChannelImplementation } from "src/types/internal/ChannelImplementation";

/** What a test of the contract works with. */
export type TestedChannel = {
  world: ReturnType<typeof startChannel>;
  provider: ChannelHarness["provider"];
  /** What the channel says about itself. */
  channel: ChannelImplementation;
};
