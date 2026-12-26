import type { ChannelHarness } from "src/testing/channel/ChannelHarness";
import { registerAnswers } from "src/testing/channel/registerAnswers";
import type { RegisterChannelTest } from "src/testing/channel/RegisterChannelTest";
import { registerDoubts } from "src/testing/channel/registerDoubts";
import { registerReceipts } from "src/testing/channel/registerReceipts";
import { registerTogether } from "src/testing/channel/registerTogether";
import { startChannel } from "src/testing/channel/startChannel";
import type { Trouble } from "src/types/Trouble";

/**
 * Checks everything that Pong expects from a channel: that it never claims more than its provider said, and that nobody gets a message twice. It brings no test framework: hand it yours.
 *
 * @example
 * ```ts
 * testChannel({ test, create: startPager });
 * ```
 */
export const testChannel = <Address>({
  test,
  create,
  never = [],
}: {
  test: (name: string, run: () => Promise<void>) => void;
  create: () => Promise<ChannelHarness<Address>>;
  /** What this provider never says: not when it is asked to send something, and `refused` and `delivered` not even later. */
  never?: ("refused" | "address-gone" | "delivered")[];
}) => {
  const register: RegisterChannelTest = (name, run) => {
    test(name, async () => {
      const { channel, addresses, provider, dispose } = await create();
      const { behave, tell, ...others } = provider;

      const find = (address: unknown) =>
        addresses.find((one) => one === address);

      try {
        await run({
          world: startChannel({ channel, addresses }),
          provider: {
            ...others,
            behave: (how, address) => {
              behave(how, find(address));
            },
            tell:
              tell &&
              ((confirmation, address) => {
                tell(confirmation, find(address));
              }),
          },
          channel: channel["~pong"].implementation,
        });
      } finally {
        await dispose();
      }
    });
  };

  const isPossible = (said: Trouble | "delivered") =>
    never.every((one) => one !== said);

  registerAnswers(register, isPossible);
  registerDoubts(register);
  registerTogether(register, isPossible);
  registerReceipts(register, isPossible);
};
