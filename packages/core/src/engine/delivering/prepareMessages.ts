import { getRetry } from "src/engine/delivering/getRetry";
import { judgeMessages } from "src/engine/delivering/judgeMessages";
import { replaceGo } from "src/engine/delivering/replaceGo";
import { writeWords } from "src/engine/delivering/writeWords";
import type { Asked } from "src/types/internal/Asked";
import type { Engine } from "src/types/internal/Engine";
import type { Prepared } from "src/types/internal/Prepared";
import type { Verdict } from "src/types/internal/Verdict";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredMessage } from "src/types/StoredMessage";

/** First each message, and then the words for those that may go. Everything that the app does here gets its own patience. */
export const prepareMessages = async (
  engine: Engine,
  delivery: StoredDelivery,
  options: {
    name: string;
    now: number;
    messages: StoredMessage[];
    timing: Map<string, Verdict>;
    asked: Extract<Asked, { status: "go" }>;
  },
): Promise<Prepared> => {
  const { name, now, messages, timing, asked } = options;

  const judged = await judgeMessages(engine, delivery, {
    name,
    messages: messages.filter(({ id }) => timing.get(id)?.status === "go"),
    to: asked.person,
    now,
  });

  const verdicts = new Map([
    ...timing,
    ...judged.map(({ stored, verdict }): [string, Verdict] => [
      stored.id,
      verdict,
    ]),
  ]);

  const going = judged.filter(({ verdict }) => verdict.status === "go");

  if (going.length === 0) {
    return { timing, verdicts, ready: null };
  }

  const { ready, included } = await writeWords(engine, delivery, {
    name,
    going,
    asked,
    now,
  });

  return {
    timing,
    verdicts: replaceGo(verdicts, (id): Verdict => {
      if (included.has(id)) {
        return { status: "go" };
      }

      return getRetry(delivery, { id, reason: "threw", now });
    }),
    ready,
  };
};
