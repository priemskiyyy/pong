import { getLeaveLock } from "src/engine/getLeaveLock";
import type { Choice } from "src/types/internal/Choice";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Waits for a worker that takes its last look right now. So once this is written down, nothing leaves any more that it forbids. */
export const writePreference = async (
  transaction: StoreTransaction,
  preference: Choice & { person: string },
) => {
  await transaction.lock(getLeaveLock(preference));
  await transaction.preferences.write(preference);
};
