import { refuse } from "src/engine/setup/refuse";
import { isSecureLink } from "src/engine/values/isSecureLink";
import type { Decision } from "src/types/Decision";
import type { Moment } from "src/types/Moment";
import type { Plugin } from "src/types/Plugin";

/**
 * Unlocks `kind: "news"`: only for people who said yes, with a link to leave in every message.
 *
 * @example
 * ```ts
 * plugins: [consent({ url: "https://acme.com/unsubscribe" })]
 * ```
 */
export const consent = ({
  url,
}: {
  url: `https://${string}`;
}): Plugin<"consent", "news"> => {
  if (!isSecureLink(url)) {
    refuse(
      `consent() needs a link that starts with https://, and not "${url}"`,
    );
  }

  return {
    "~pong": {
      type: "plugin",
      name: "consent",
      implementation: {
        before: ({ notification, preference }: Moment): Decision => {
          if (notification.kind === "news" && preference !== true) {
            return { status: "drop" };
          }

          return { status: "go" };
        },
        after: null,
        unlocks: { type: "news", url },
        counts: null,
        tracing: null,
      },
    },
  };
};
