import type { Fields } from "src/types/Fields";
import type { Values } from "src/types/internal/Values";
import type { Kind } from "src/types/Kind";

type Use = "now" | { after?: string | undefined; unless?: string | undefined };

/** What `pong.notification()` was given, of which nobody knows the exact types any more. */
export type NotificationDefinition = {
  kind: Kind;
  to: string;
  data: Fields;
  access: "everyone" | ((message: Values) => unknown);
  channels: {
    [channel: string]:
      | Use
      | {
          when?: Use | undefined;
          content?: ((message: Values) => unknown) | undefined;
          default?: "off" | undefined;
        }
      | undefined;
  };
  content: (message: Values) => unknown;
  group?: { by: (message: Values) => unknown; within: string } | undefined;
  unique?: ((message: Values) => unknown) | undefined;
  expires?: string | undefined;
  relevant?: ((message: Values) => unknown) | undefined;
  limit?: { max: number; within: string } | undefined;
  again?: { after: string } | undefined;
};
