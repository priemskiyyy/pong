import type { Answer } from "src/types/Answer";
import type { Confirms } from "src/types/Confirms";
import type { Duration } from "src/types/Duration";
import type { OutputOf } from "src/types/internal/OutputOf";
import type { Opens } from "src/types/Opens";
import type { Outgoing } from "src/types/Outgoing";
import type { Rate } from "src/types/Rate";
import type { Secrets } from "src/types/Secrets";
import type { StandardSchema } from "src/types/StandardSchema";

/**
 * What a channel is, apart from its content. `address` and `send` are required, and every other default is the safe one.
 *
 * @example
 * ```ts
 * const pager = channel({
 *   address: z.string(),
 *   content: ({ title }) => ({ title }),
 *   send: async ({ address, content }) => page(address, content.title),
 * });
 * ```
 */
export type ChannelOptions<
  Address extends StandardSchema,
  Rendered,
  MaySecret extends Secrets,
  Confirming extends Confirms,
  Opening extends Opens,
> = {
  address: Address;
  /** `"page"` for a provider whose messages open a page of the app itself. `send` gets that `page`, and a notification that goes there cannot open a `link()`. */
  opens?: Opening;
  /** Throwing, or taking longer than 30 seconds, means that nobody knows if it was sent. */
  send: (
    message: Outgoing<
      OutputOf<Address>,
      NoInfer<Rendered>,
      NoInfer<Opening>
    > & {
      signal: AbortSignal;
    },
  ) => Promise<Answer<NoInfer<Confirming>>>;
  /** May it carry a `secret()`, such as a sign-in code? Without it: never. */
  secrets?: MaySecret;
  /** Makes no sound, so quiet hours and limits let it through. */
  silent?: boolean;
  /** Its messages are what `person().inbox()` lists. */
  inbox?: boolean;
  /** How long the provider remembers `key`. Without it, a doubtful message is never sent again. */
  idempotent?: Duration;
  /** Only if you know it. A `busy` answer slows down by itself. */
  rate?: { total?: Rate; address?: Rate };
  /** Many in one request, with an answer for each of them in the same order. If nobody knows about some of them, answer with an error in their place, and throw if that is so for all. Then the same batch comes again with the same key, if the provider remembers it. What is urgent, or alone, goes through `send`. */
  batch?: {
    max: number;
    /** What the provider does not take in a batch, such as an email with an attachment, goes through `send`: `fits: ({ content }) => content.attachments.length === 0`. So it has a time and a doubt of its own. Without it, everything fits. */
    fits?: (
      message: Outgoing<OutputOf<Address>, NoInfer<Rendered>, NoInfer<Opening>>,
    ) => boolean;
    send: (batch: {
      key: string;
      messages: Outgoing<
        OutputOf<Address>,
        NoInfer<Rendered>,
        NoInfer<Opening>
      >[];
      signal: AbortSignal;
    }) => Promise<(Answer<NoInfer<Confirming>> | Error)[]>;
  };
  /** Does the provider tell us later if it arrived? */
  confirms?: Confirming | Extract<Confirms, object>;
};
