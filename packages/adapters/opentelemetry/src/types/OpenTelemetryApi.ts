import type {
  ContextAPI,
  ROOT_CONTEXT,
  SpanKind,
  SpanStatusCode,
  TraceAPI,
} from "@opentelemetry/api";

/**
 * The part of `@opentelemetry/api` that is used. The module itself fits.
 *
 * @example
 * ```ts
 * import * as api from "@opentelemetry/api";
 *
 * const same: OpenTelemetryApi = api;
 * ```
 */
export type OpenTelemetryApi = {
  trace: Pick<
    TraceAPI,
    | "getTracer"
    | "getSpanContext"
    | "setSpan"
    | "setSpanContext"
    | "isSpanContextValid"
  >;
  context: Pick<ContextAPI, "active" | "with">;
  ROOT_CONTEXT: typeof ROOT_CONTEXT;
  SpanKind: Pick<typeof SpanKind, "CLIENT" | "INTERNAL">;
  SpanStatusCode: Pick<typeof SpanStatusCode, "ERROR">;
};
