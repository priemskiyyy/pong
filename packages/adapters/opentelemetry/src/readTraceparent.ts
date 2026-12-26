import type { OpenTelemetryApi } from "src/types/OpenTelemetryApi";

/** The active span as a W3C `traceparent`, or `null` if there is none. */
export const readTraceparent = ({ trace, context }: OpenTelemetryApi) => {
  const active = trace.getSpanContext(context.active());

  if (active === undefined || !trace.isSpanContextValid(active)) {
    return null;
  }

  const { traceId, spanId, traceFlags } = active;

  return `00-${traceId}-${spanId}-${traceFlags.toString(16).padStart(2, "0")}`;
};
