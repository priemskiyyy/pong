import { listSends } from "src/races/laws/listSends";
import type { Snapshot } from "src/races/types/Snapshot";

/** Law 1: rolled back means never sent. */
export const findUnsent = (snapshot: Snapshot) =>
  snapshot.requests.flatMap(({ number, ids }) =>
    ids.flatMap((id) => {
      if (listSends(snapshot, id).length > 0) {
        return [];
      }

      return [`request ${number} is about ${id}, and nobody sent that`];
    }),
  );
