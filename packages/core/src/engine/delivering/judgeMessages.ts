import { getRetry } from "src/engine/delivering/getRetry";
import { judgeMessage } from "src/engine/delivering/judgeMessage";
import { loadMessage } from "src/engine/delivering/loadMessage";
import { loadMessages } from "src/engine/delivering/loadMessages";
import { getNotification } from "src/engine/getNotification";
import { reportThrow } from "src/engine/reportThrow";
import { assertUnreachable } from "src/engine/values/assertUnreachable";
import { withPatience } from "src/engine/values/withPatience";
import type { Engine } from "src/types/internal/Engine";
import type { Loaded } from "src/types/internal/Loaded";
import type { PersonRecord } from "src/types/internal/PersonRecord";
import type { Values } from "src/types/internal/Values";
import type { Verdict } from "src/types/internal/Verdict";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredMessage } from "src/types/StoredMessage";

type Judged = { stored: StoredMessage; data: Values; verdict: Verdict };

/** Every message is judged on its own, so that one never takes the others with it, neither with an error nor by taking forever. */
export const judgeMessages = async (
  engine: Engine,
  delivery: StoredDelivery,
  options: {
    name: string;
    messages: StoredMessage[];
    to: PersonRecord;
    now: number;
  },
): Promise<Judged[]> => {
  const { name, messages, to, now } = options;
  const { patience } = engine.environment;
  const { settle } = engine.app;
  const notification = getNotification(engine.app, name);

  const loadTogether = async () => {
    try {
      return await withPatience(patience, () =>
        loadMessages(settle, notification, messages),
      );
    } catch (error) {
      reportThrow(engine, delivery, error);

      return null;
    }
  };

  const judgeLoaded = async (
    stored: StoredMessage,
    loaded: Loaded,
  ): Promise<Judged> => {
    if (loaded.status === "gone") {
      return {
        stored,
        data: {},
        verdict: { status: "end", outcome: { status: "dropped", by: "gone" } },
      };
    }

    if (loaded.status === "outdated") {
      reportThrow(engine, delivery, loaded.error);

      return {
        stored,
        data: {},
        verdict: getRetry(delivery, { id: stored.id, reason: "outdated", now }),
      };
    }

    if (loaded.status !== "loaded") {
      return assertUnreachable(loaded);
    }

    const { data } = loaded;

    return {
      stored,
      data,
      verdict: await judgeMessage(settle, notification, { data, to, now }),
    };
  };

  const judge = async (
    stored: StoredMessage,
    load: () => Promise<Loaded>,
  ): Promise<Judged> => {
    try {
      return await withPatience(patience, async () =>
        judgeLoaded(stored, await load()),
      );
    } catch (error) {
      reportThrow(engine, delivery, error);

      return {
        stored,
        data: {},
        verdict: getRetry(delivery, { id: stored.id, reason: "threw", now }),
      };
    }
  };

  // One message alone has nobody that it could hold up.
  const together = messages.length > 1 ? await loadTogether() : null;

  if (together === null) {
    return Promise.all(
      messages.map((stored) =>
        judge(stored, () => loadMessage(settle, notification, stored)),
      ),
    );
  }

  return Promise.all(
    together.map(({ stored, loaded }) => judge(stored, async () => loaded)),
  );
};
