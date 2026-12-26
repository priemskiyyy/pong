import { getOutcomes } from "src/engine/getOutcomes";
import { toStableJson } from "src/engine/values/toStableJson";
import type { Change } from "src/types/internal/Change";
import type { StoredEntry } from "src/types/StoredEntry";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Adds what is new to the history, and answers with exactly that. */
export const recordOutcomes = async (
  transaction: StoreTransaction,
  outcomes: Change["outcomes"],
  { channel, now }: { channel: string; now: number },
): Promise<StoredEntry[]> => {
  const history = await transaction.history.read([...outcomes.keys()]);

  const entries = [...outcomes].flatMap(([message, outcome]) => {
    const last = getOutcomes(history, message).get(channel);

    if (last !== undefined && toStableJson(last) === toStableJson(outcome)) {
      return [];
    }

    return [{ message, channel, at: now, outcome }];
  });

  await transaction.history.add(entries);

  return entries;
};
