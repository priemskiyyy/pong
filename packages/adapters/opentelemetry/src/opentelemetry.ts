import type { Plugin } from "@priemskiyyy/pong";
import { follow } from "src/following/follow";
import { readTraceparent } from "src/readTraceparent";
import type { OpenTelemetryOptions } from "src/types/OpenTelemetryOptions";

/**
 * Makes every delivery a span in the trace of the request that sent it, however much later it goes. No span says who gets it or what it says.
 *
 * @example
 * ```ts
 * import * as api from "@opentelemetry/api";
 *
 * plugins: [opentelemetry({ api })]
 * ```
 */
export const opentelemetry = ({
  api,
}: OpenTelemetryOptions): Plugin<"opentelemetry", never> => ({
  "~pong": {
    type: "plugin",
    name: "opentelemetry",
    implementation: {
      before: null,
      after: null,
      unlocks: null,
      counts: null,
      tracing: {
        read: () => readTraceparent(api),
        follow: (request, send) => follow(api, request, send),
      },
    },
  },
});
