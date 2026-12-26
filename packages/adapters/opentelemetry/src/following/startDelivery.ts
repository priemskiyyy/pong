import type { Link } from "@opentelemetry/api";
import { getTracer } from "src/following/getTracer";
import { toSpanContext } from "src/toSpanContext";
import type { Followed } from "src/types/internal/Followed";
import type { OpenTelemetryApi } from "src/types/OpenTelemetryApi";

/** The span of one delivery. It belongs to the request of its newest message, and has a link to those of the others. */
export const startDelivery = (
  api: OpenTelemetryApi,
  { channel }: Pick<Followed, "channel">,
  { id, notification, messages, tries, seats }: Followed["deliveries"][number],
  { isAlone, links }: { isAlone: boolean; links: Link[] },
) => {
  const [newest, ...older] = messages;
  const parent = newest?.trace ?? null;

  const others = new Set(
    older.flatMap(({ trace }) => {
      if (trace === null || trace === parent) {
        return [];
      }

      return [trace];
    }),
  );

  return getTracer(api).startSpan(
    `pong ${channel} ${notification.name}`,
    {
      kind: isAlone ? api.SpanKind.CLIENT : api.SpanKind.INTERNAL,
      attributes: {
        "pong.channel": channel,
        "pong.notification": notification.name,
        "pong.kind": notification.kind,
        "pong.delivery.id": id,
        "pong.message.id": newest?.id ?? "",
        "pong.message.count": messages.length,
        "pong.address.count": seats,
        "pong.tries": tries,
      },
      links: [
        ...links,
        ...[...others].map((trace) => ({ context: toSpanContext(trace) })),
      ],
    },
    parent === null
      ? api.ROOT_CONTEXT
      : api.trace.setSpanContext(api.ROOT_CONTEXT, toSpanContext(parent)),
  );
};
