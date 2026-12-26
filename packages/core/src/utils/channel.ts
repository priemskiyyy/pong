import { readChannel } from "src/engine/setup/readChannel";
import type { Channel } from "src/types/Channel";
import type { ChannelOptions } from "src/types/ChannelOptions";
import type { Confirms } from "src/types/Confirms";
import type { OpenChannelOptions } from "src/types/internal/OpenChannelOptions";
import type { OutputOf } from "src/types/internal/OutputOf";
import type { Storable } from "src/types/internal/Storable";
import type { Opens } from "src/types/Opens";
import type { Secrets } from "src/types/Secrets";
import type { Shown } from "src/types/Shown";
import type { StandardSchema } from "src/types/StandardSchema";

/**
 * A channel of your own. `content` turns the common content into this channel's form, and `send` hands it to the provider. Write them in this order, so that `send` knows its content.
 *
 * @example
 * ```ts
 * export const webhook = channel({
 *   address: z.object({ url: z.string() }),
 *   content: ({ title, text }) => ({ title, text }),
 *   send: async ({ key, address, content, signal }) => {
 *     const { status } = await post(address.url, content, { key, signal });
 *
 *     if (status < 300) {
 *       return { status: "submitted" };
 *     }
 *
 *     if (status === 429) {
 *       return { status: "busy" };
 *     }
 *
 *     // It may have arrived. Nobody knows.
 *     if (status >= 500) {
 *       throw new Error(`The webhook answered ${status}`);
 *     }
 *
 *     return { status: "rejected", reason: "refused" };
 *   },
 * });
 * ```
 */
export function channel<
  Address extends StandardSchema,
  // Without the default, TypeScript refuses a `send` that is typed somewhere else before it has read `content`.
  Content = never,
  const MaySecret extends Secrets = "never",
  const Confirming extends Confirms = "never",
  const Opening extends Opens = "link",
>(
  options: {
    content: (shown: Shown) => Content & Storable<Content>;
    render?: undefined;
  } & ChannelOptions<Address, Content, MaySecret, Confirming, Opening>,
): Channel<OutputOf<Address>, Content, MaySecret, Confirming, NoInfer<Opening>>;
/** For content that is not plain data, such as React. `render` makes it plain before it is stored. */
export function channel<
  Address extends StandardSchema,
  Content,
  Rendered,
  const MaySecret extends Secrets = "never",
  const Confirming extends Confirms = "never",
  const Opening extends Opens = "link",
>(
  options: {
    content: (shown: Shown) => Content;
    render: (
      content: NoInfer<Content>,
    ) =>
      (Rendered & Storable<Rendered>) | Promise<Rendered & Storable<Rendered>>;
  } & ChannelOptions<Address, Rendered, MaySecret, Confirming, Opening>,
): Channel<OutputOf<Address>, Content, MaySecret, Confirming, NoInfer<Opening>>;

export function channel(options: OpenChannelOptions): Channel {
  return {
    "~pong": { type: "channel", implementation: readChannel(options) },
  };
}
