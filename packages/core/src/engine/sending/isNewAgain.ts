import { getOutcomes } from "src/engine/getOutcomes";
import type { Sending } from "src/types/internal/Sending";
import type { StoredOutcome } from "src/types/internal/StoredOutcome";
import type { StoredMessage } from "src/types/StoredMessage";

const MAY_HAVE_ARRIVED = {
  pending: false,
  submitted: true,
  delivered: true,
  dropped: false,
  skipped: false,
  failed: false,
  indeterminate: true,
} satisfies Record<StoredOutcome["status"], boolean>;

/** Does the same data count as new by now? Never while the last one only waits, or they would get both. */
export const isNewAgain = async (
  { transaction, now, notification: { again } }: Sending,
  { id, sent }: StoredMessage,
) => {
  if (again === null || now - sent < again.after) {
    return false;
  }

  const history = await transaction.history.read([id]);

  const statuses = [...getOutcomes(history, id).values()].map(
    ({ status }) => status,
  );

  return (
    statuses.some((status) => MAY_HAVE_ARRIVED[status]) ||
    !statuses.includes("pending")
  );
};
