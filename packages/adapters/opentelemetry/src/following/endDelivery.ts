import type { Span } from "@opentelemetry/api";
import type { Reply } from "src/types/internal/Reply";
import type { OpenTelemetryApi } from "src/types/OpenTelemetryApi";

/** What the provider said, without its words: they can name somebody. */
export const endDelivery = (
  { SpanStatusCode }: OpenTelemetryApi,
  span: Span,
  reply: Reply,
) => {
  span.setAttribute("pong.reply", reply);

  if (reply === "rejected" || reply === "unknown") {
    span.setAttribute("error.type", reply);
    span.setStatus({ code: SpanStatusCode.ERROR });
  }

  span.end();
};
