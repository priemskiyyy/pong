import { claimReceipts } from "src/engine/asking/claimReceipts";
import { isUnanswered } from "src/engine/asking/isUnanswered";
import { readReceipts } from "src/engine/asking/readReceipts";
import { HANDS } from "src/engine/HANDS";
import { reportThrow } from "src/engine/reportThrow";
import { confirm } from "src/engine/settling/confirm";
import { withPatience } from "src/engine/values/withPatience";
import { workThrough } from "src/engine/values/workThrough";
import type { Engine } from "src/types/internal/Engine";

/** Asks the provider of one channel what became of the messages that it took a while ago. Says if there was anything to ask about. */
export const askNext = async (engine: Engine, channel: string) => {
  const { confirms } = engine.app.channels.get(channel) ?? {};

  if (typeof confirms !== "object") {
    return false;
  }

  const { after, check } = confirms;
  const [first, ...others] = await claimReceipts(engine, { channel, after });

  if (first === undefined) {
    return false;
  }

  const ids = new Set(
    [first, ...others].flatMap(({ lifecycle }) => {
      if (lifecycle.state !== "done") {
        return [];
      }

      return lifecycle.receipts
        .filter(isUnanswered)
        .flatMap(({ id }) => id ?? []);
    }),
  );

  // It was one request, so an error is told once.
  const report = (error: unknown) => reportThrow(engine, first, error);

  const ask = async () => {
    try {
      return await withPatience(engine.environment.patience, () =>
        check([...ids].map((id) => ({ id }))),
      );
    } catch (error) {
      report(error);

      return [];
    }
  };

  const receipts = readReceipts(channel, await ask(), report);

  await workThrough(receipts, HANDS, ({ id, confirmation }) =>
    confirm(engine, channel, { id }, confirmation),
  );

  return true;
};
