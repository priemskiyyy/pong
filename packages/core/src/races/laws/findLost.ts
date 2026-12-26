import { IDS } from "src/races/IDS";
import { listForgets } from "src/races/laws/listForgets";
import { listSends } from "src/races/laws/listSends";
import type { Snapshot } from "src/races/types/Snapshot";

/** Law 11: every message that was committed is known, and nothing else is. One that was sent before Bob was forgotten is gone, and one of the same moment can be. */
export const findLost = (snapshot: Snapshot) =>
  IDS.flatMap((id) => {
    const sends = listSends(snapshot, id);
    const isSent = sends.length > 0;
    const isKnown = snapshot.outcomes.some((one) => one.id === id);

    const isForgotten = listForgets(snapshot).some(({ end }) =>
      sends.every(({ round }) => end === null || round <= end),
    );

    if (isSent === isKnown || !snapshot.isOver || (isForgotten && !isKnown)) {
      return [];
    }

    return [`${id} was sent: ${isSent}. explain() knows it: ${isKnown}`];
  });
