import { findSameKey } from "src/oracles/models/findSameKey";
import type { PastWorld } from "src/oracles/types/PastWorld";

/** For every request, the minute that its words have to know: when it left, and for one that is tried again, when it left the first time. */
export const listWritten = (past: PastWorld) =>
  past.log.requests.map((request) => {
    const [first = request] = findSameKey(past, request);

    return { request, minute: first.time };
  });
