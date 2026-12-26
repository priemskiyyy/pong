import { getTracer } from "src/following/getTracer";
import type { Followed } from "src/types/internal/Followed";
import type { OpenTelemetryApi } from "src/types/OpenTelemetryApi";

/** The one call for many deliveries. It belongs to several requests, so it is a trace of its own. */
export const startBatch = (
  api: OpenTelemetryApi,
  { channel, deliveries }: Followed,
  id: string,
) =>
  getTracer(api).startSpan(
    `pong ${channel} batch`,
    {
      kind: api.SpanKind.CLIENT,
      attributes: {
        "pong.channel": channel,
        "pong.batch.id": id,
        "pong.batch.size": deliveries.length,
      },
    },
    api.ROOT_CONTEXT,
  );
