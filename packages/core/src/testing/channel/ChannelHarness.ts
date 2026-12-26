import type { Channel } from "src/types/Channel";
import type { Confirmation } from "src/types/Confirmation";
import type { Trouble } from "src/types/Trouble";

/**
 * What `testChannel()` needs: the channel, and a provider behind it that does what a test says. The closer it is to the real one, the more the tests say. A small server that the real SDK talks to is best.
 *
 * @example
 * ```ts
 * const create = async (): Promise<ChannelHarness<string>> => {
 *   const provider = await startProvider();
 *   const channel = pager({ client: () => new Pager({ url: provider.url }) });
 *
 *   return {
 *     channel,
 *     addresses: ["one", "two", "three"],
 *     provider,
 *     dispose: provider.close,
 *   };
 * };
 * ```
 */
export type ChannelHarness<Address = unknown> = {
  channel: Channel<Address>;
  /** Three different ones that the provider takes. */
  addresses: [Address, Address, Address];
  provider: {
    /** What it does from now on, with everything, or only with what goes to one address. `timeout`: it took nothing, and the connection broke. `crash-after-submit`: it took it, and the answer got lost. */
    behave: (
      how: "works" | Exclude<Trouble, "unwanted">,
      address?: Address,
    ) => void;
    /** What it took so far. `text` is all that it got about this message, in one string. `id` is what it calls the message later. With it, the tests check that the channel answered with the same one, because otherwise no webhook ever finds its message. */
    listTaken: () => {
      address: Address;
      text: string;
      id?: string | undefined;
    }[];
    /** How often it was asked to send something. */
    countRequests: () => number;
    /** Only for a channel whose `confirms` has a `check`: what the provider answers from now on when it is asked about the messages to this address. Until then it knows nothing about them. */
    tell?:
      ((confirmation: Confirmation, address?: Address) => void) | undefined;
  };
  dispose: () => Promise<void>;
};
