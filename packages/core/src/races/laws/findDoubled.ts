import { IDS } from "src/races/IDS";
import { listForgets } from "src/races/laws/listForgets";
import { listSends } from "src/races/laws/listSends";
import type { Snapshot } from "src/races/types/Snapshot";

/** Law 7: the same message is one, also if two servers send it at the same time. Only after "cancel" and "forget" it is a new one. */
export const findDoubled = (snapshot: Snapshot) =>
  IDS.flatMap((id) => {
    const queued = listSends(snapshot, id).filter(
      ({ answer }) => answer === "queued",
    );

    const cancelled = snapshot.jobs.filter(
      ({ action }) => action.type === "cancel" && action.id === id,
    );

    const beginnings = 1 + cancelled.length + listForgets(snapshot).length;

    if (queued.length <= beginnings) {
      return [];
    }

    return [`${id} was "queued" ${queued.length} times`];
  });
