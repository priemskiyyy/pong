import type { OpenTelemetryApi } from "src/types/OpenTelemetryApi";

/**
 * What `opentelemetry()` needs.
 *
 * @example
 * ```ts
 * import * as api from "@opentelemetry/api";
 *
 * const options: OpenTelemetryOptions = { api };
 * ```
 */
export type OpenTelemetryOptions = {
  /** The module `@opentelemetry/api`, the one that your SDK registers itself with. */
  api: OpenTelemetryApi;
};
