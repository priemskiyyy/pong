import type { OpenTelemetryApi } from "src/types/OpenTelemetryApi";

export const getTracer = ({ trace }: OpenTelemetryApi) =>
  trace.getTracer("@priemskiyyy/pong-opentelemetry");
