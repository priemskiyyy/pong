import { describeMoment } from "src/development/page/describeMoment";
import type { Outbox } from "src/development/types/Outbox";

/** Why it is later than the app wanted, or nothing. */
export const describeHold = (held: Outbox["waiting"][number]["held"]) => {
  if (held === null) {
    return "";
  }

  return `, held back by ${held.by} at ${describeMoment(held.since).time}`;
};
