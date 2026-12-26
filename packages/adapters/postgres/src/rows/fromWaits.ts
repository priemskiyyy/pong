import type { StoredDelivery } from "@priemskiyyy/pong";
import { assertUnreachable } from "src/rows/assertUnreachable";

/** What can wake it, and its place if that is a line. */
export const fromWaits = (waits: StoredDelivery["waits"]) => {
  if (waits.for === "line") {
    return { wakes: waits.for, line: waits.line, line_place: waits.place };
  }

  if (waits.for === "time" || waits.for === "channel") {
    return { wakes: waits.for, line: null, line_place: null };
  }

  return assertUnreachable(waits);
};
