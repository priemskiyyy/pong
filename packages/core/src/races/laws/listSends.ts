import type { Snapshot } from "src/races/types/Snapshot";

/** What the app sent for good, and the round in which everybody else could see it. A rolled back one never happened. */
export const listSends = ({ jobs, committed }: Snapshot, id: string) =>
  jobs.flatMap(({ action, state, answer, transaction, end }) => {
    if (action.type !== "send" || action.id !== id || state !== "done") {
      return [];
    }

    if (transaction === null) {
      return [{ answer, round: end ?? Infinity }];
    }

    return committed.flatMap(({ number, round }) => {
      if (number !== transaction) {
        return [];
      }

      return [{ answer, round }];
    });
  });
