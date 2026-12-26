import type { ReadableSpan } from "@opentelemetry/sdk-trace";

/** Is one the parent of the other, in the same trace? */
export const isInside = (span: ReadableSpan, parent: ReadableSpan) =>
  span.spanContext().traceId === parent.spanContext().traceId &&
  span.parentSpanContext?.spanId === parent.spanContext().spanId;
