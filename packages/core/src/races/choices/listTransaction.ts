import { assertUnreachable } from "src/engine/values/assertUnreachable";
import { weigh } from "src/races/choices/weigh";
import type { Snapshot } from "src/races/types/Snapshot";
import type { Weighed } from "src/races/types/Weighed";

/** What the app does with its own transaction. */
export const listTransaction = (
  { transaction, jobs }: Snapshot,
  sent: string[],
): Weighed[] => {
  if (transaction === "none") {
    return weigh(10, [{ type: "open" }]);
  }

  if (transaction === "broken") {
    return weigh(30, [{ type: "roll back" }]);
  }

  if (transaction !== "open") {
    return assertUnreachable(transaction);
  }

  const inside = [
    ...sent.flatMap((id) => weigh(10, [{ type: "send", id, isInside: true }])),
    ...weigh(10, [{ type: "roll back" }]),
  ];

  const isSending = jobs.some(
    ({ action, state }) => state === "running" && action.type === "send",
  );

  // An app waits for its own sends, and only then it commits.
  if (isSending) {
    return inside;
  }

  return [...inside, ...weigh(30, [{ type: "commit" }])];
};
