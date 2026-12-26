import type { SpanContext } from "@opentelemetry/api";

/** A W3C `traceparent` that Pong kept. The span is over, and was maybe on another server. */
export const toSpanContext = (traceparent: string): SpanContext => {
  const [, traceId = "", spanId = "", flags = ""] = traceparent.split("-");

  return {
    traceId,
    spanId,
    traceFlags: parseInt(flags, 16),
    isRemote: true,
  };
};
