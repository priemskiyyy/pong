import { endDelivery } from "src/following/endDelivery";
import { startBatch } from "src/following/startBatch";
import { startDelivery } from "src/following/startDelivery";
import type { Followed } from "src/types/internal/Followed";
import type { Reply } from "src/types/internal/Reply";
import type { OpenTelemetryApi } from "src/types/OpenTelemetryApi";

/** Lets the request go inside of a span, so that whatever its channel calls is in there too. */
export const follow = async (
  api: OpenTelemetryApi,
  request: Followed,
  send: () => Promise<Reply[]>,
) => {
  const { batch, deliveries } = request;
  const together = batch === null ? null : startBatch(api, request, batch);

  const spans = deliveries.map((delivery) =>
    startDelivery(api, request, delivery, {
      isAlone: together === null,
      links: together === null ? [] : [{ context: together.spanContext() }],
    }),
  );

  const [first] = spans;
  const outer = together ?? first;

  if (outer === undefined) {
    return;
  }

  const replies = await api.context.with(
    api.trace.setSpan(api.ROOT_CONTEXT, outer),
    send,
  );

  for (const [index, span] of spans.entries()) {
    endDelivery(api, span, replies[index] ?? "unknown");
  }

  together?.end();
};
