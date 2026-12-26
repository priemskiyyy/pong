import { getTracer } from "src/engine/tracing/getTracer";
import { reportLost } from "src/engine/tracing/reportLost";
import type { Engine } from "src/types/internal/Engine";

/** A W3C `traceparent`. A store could refuse anything else, and with it the message. */
const TRACE = /^[0-9a-f]{2}-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$/;

/** The trace of whoever sends right now, or `null`. */
export const readTrace = ({ app }: Pick<Engine, "app">) => {
  const tracer = getTracer(app);

  if (tracer === null) {
    return null;
  }

  try {
    const trace = tracer.tracing.read();

    if (trace === null || !TRACE.test(trace)) {
      return null;
    }

    return trace;
  } catch (error) {
    reportLost(tracer.name, error);

    return null;
  }
};
