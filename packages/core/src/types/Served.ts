import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { ExplainByName } from "src/types/internal/ExplainByName";
import type { Handle } from "src/types/internal/Handle";
import type { OpenStore } from "src/types/internal/OpenStore";
import type { PersonFor } from "src/types/internal/PersonFor";
import type { Notification } from "src/types/Notification";
import type { Someone } from "src/types/Someone";
import type { Worker } from "src/types/Worker";

/**
 * What `serve()` returns: `notify` sends, `worker` delivers, and `person` knows everything about one person.
 *
 * @example
 * ```ts
 * export const served = pong.serve({ chat, orders });
 * export const { notify, worker } = served;
 * ```
 */
export type Served<
  Features,
  Channels,
  Recipients,
  Transaction,
  PluginName extends string,
  Unlocked,
> = {
  "~pong": {
    type: "served";
    types?:
      | {
          features: Features;
          channels: Channels;
          recipients: Recipients;
          transaction: Transaction;
          unlocked: Unlocked;
        }
      | undefined;
    implementation: AppImplementation;
    history: OpenStore["history"];
    explain: ExplainByName;
  };
  notify: {
    [Feature in keyof Features]: {
      [
        Name in keyof Features[Feature]
      ]: Features[Feature][Name] extends Notification<infer Described>
        ? Handle<Described, Transaction, PluginName, Unlocked>
        : never;
    };
  };
  worker: Worker;
  /** The page behind the link in every news message. */
  unsubscribe: (
    token: string,
  ) => Promise<{ status: "done" } | { status: "unknown-token" }>;
  person: <Who extends Someone<Recipients>>(
    who: Who,
  ) => PersonFor<Features, Channels, Recipients, Who, Unlocked>;
  /** Answers the hooks of `@priemskiyyy/pong-react`: the inbox and the switches of the person that `as` names. Take that one from your own session, and never from the request. */
  respond: (
    request: Request,
    options: { as: Someone<Recipients> },
  ) => Promise<Response>;
};
