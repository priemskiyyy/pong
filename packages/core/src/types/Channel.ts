import type { Confirms } from "src/types/Confirms";
import type { ChannelImplementation } from "src/types/internal/ChannelImplementation";
import type { Opens } from "src/types/Opens";
import type { Secrets } from "src/types/Secrets";

/**
 * A way to reach a person, made with `channel()` or by an adapter. Its type knows the address it needs and the content it takes, if it may carry secrets, and if its provider confirms.
 *
 * @example
 * ```ts
 * export const email: Channel<
 *   string,
 *   { subject: string; html: string },
 *   "allowed",
 *   "webhook"
 * > = resend(options);
 * ```
 */
export type Channel<
  Address = unknown,
  Content = unknown,
  MaySecret extends Secrets = Secrets,
  Confirming extends Confirms = Confirms,
  Opening extends Opens = Opens,
> = {
  "~pong": {
    type: "channel";
    types?:
      | {
          address: Address;
          content: Content;
          secrets: MaySecret;
          confirms: Confirming;
          opens: Opening;
        }
      | undefined;
    implementation: ChannelImplementation;
  };
};
