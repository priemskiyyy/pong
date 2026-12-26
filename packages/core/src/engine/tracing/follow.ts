import { getTracer } from "src/engine/tracing/getTracer";
import { reportLost } from "src/engine/tracing/reportLost";
import { sendOnce } from "src/engine/tracing/sendOnce";
import type { Answered } from "src/types/internal/Answered";
import type { Engine } from "src/types/internal/Engine";
import type { TracedReply } from "src/types/internal/TracedReply";
import type { TracedRequest } from "src/types/internal/TracedRequest";

const toReply = ({ result }: Answered): TracedReply => {
  if (result.status === "doubt") {
    return "unknown";
  }

  return result.status;
};

/** Lets a request go, and lets the plugin that follows messages see it. Nobody waits for that plugin. */
export const follow = <All extends Answered[]>(
  { app }: Pick<Engine, "app">,
  request: TracedRequest,
  send: () => Promise<All>,
): Promise<All> => {
  const tracer = getTracer(app);

  if (tracer === null) {
    return send();
  }

  // A plugin that calls it again, or much too late, gets the same answer.
  const release = sendOnce(send);

  const watch = async () => {
    await tracer.tracing.follow(request, async () => {
      const answered = await release();

      return answered.map(toReply);
    });
  };

  watch().catch((error: unknown) => reportLost(tracer.name, error));

  return release();
};
