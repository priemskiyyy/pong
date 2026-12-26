import { IDS } from "src/races/IDS";
import { listSends } from "src/races/laws/listSends";
import type { Action } from "src/races/types/Action";
import type { ProviderRequest } from "src/races/types/ProviderRequest";
import type { Snapshot } from "src/races/types/Snapshot";

/** A request that is tried again is exactly the same, also if somebody saw one of its messages in the meantime. Another one still waits for it, there or in the same batch. */
const isAgainForOthers = (
  requests: ProviderRequest[],
  { number, key, ids, batch }: ProviderRequest,
) =>
  (batch?.ids ?? ids).length > 1 &&
  requests.slice(0, number - 1).some((before) => before.key === key);

const listStopped = (action: Action) => {
  if (action.type === "forget") {
    return IDS;
  }

  if (action.type === "seen" || action.type === "cancel") {
    return [action.id];
  }

  return [];
};

/** Whoever saw or cancelled something gets nothing more about it, and somebody who was forgotten gets nothing at all. What was on its way already cannot be stopped, and what is sent again later is something new. */
export const findIgnored = (snapshot: Snapshot) =>
  snapshot.jobs.flatMap(({ action, state, after, round }) => {
    if (state !== "done" || after === null) {
      return [];
    }

    const stopped = listStopped(action).filter((id) =>
      listSends(snapshot, id).every((send) => send.round < round),
    );

    return snapshot.requests.slice(after).flatMap((request) => {
      const ignored = request.ids.filter((id) => stopped.includes(id));

      if (
        ignored.length === 0 ||
        (action.type !== "forget" &&
          isAgainForOthers(snapshot.requests, request))
      ) {
        return [];
      }

      return [
        `request ${request.number} is about ${ignored.join("+")} after "${action.type}"`,
      ];
    });
  });
