import { getOutcomes } from "src/engine/getOutcomes";
import { spread } from "src/engine/sending/spread";
import type { Sending } from "src/types/internal/Sending";
import type { StoredOutcome } from "src/types/internal/StoredOutcome";
import type { StoredMessage } from "src/types/StoredMessage";

/** Is it on its way, or did it get there? Then there is nothing to try again. */
const WORKS = {
  pending: true,
  submitted: true,
  delivered: true,
  dropped: false,
  skipped: false,
  failed: false,
  indeterminate: false,
} satisfies Record<StoredOutcome["status"], boolean>;

const isWorking = (outcome: StoredOutcome | undefined) =>
  outcome !== undefined && WORKS[outcome.status];

/** The same message on channels that were chosen by hand, if it was never tried there or did not work. */
export const resend = async (
  sending: Sending,
  message: StoredMessage,
  at: number,
) => {
  const { transaction, only, data, group, trace } = sending;

  // Once its history is gone, nobody knows any more on which channel it arrived.
  if (only === null || message.data === null) {
    return false;
  }

  const history = await transaction.history.read([message.id]);
  const outcomes = getOutcomes(history, message.id);

  const routes = only.flatMap((channel) => {
    if (isWorking(outcomes.get(channel))) {
      return [];
    }

    return [{ channel, unless: null, due: at }];
  });

  if (routes.length === 0) {
    return false;
  }

  await transaction.messages.change(message.id, { data, group, trace });
  await spread(sending, { ...message, at, routes });

  return true;
};
