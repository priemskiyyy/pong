import { listForgets } from "src/races/laws/listForgets";
import type { Snapshot } from "src/races/types/Snapshot";

const WITHIN = 5;

/** Certainly not there. */
const MISSED = ["refused", "busy"];

/** Law 10: two pushes of one group are never closer than its window, whatever held them up. The same one once more is no second one. Whoever forgot Bob does not know either when he got the last one. */
export const findSplit = (snapshot: Snapshot) => {
  const { requests } = snapshot;

  if (listForgets(snapshot).length > 0) {
    return [];
  }

  const pushes = requests.filter(
    ({ channel, answer, key }, index) =>
      channel === "push" &&
      !MISSED.includes(answer) &&
      requests.findIndex((one) => one.key === key) === index,
  );

  return pushes.flatMap(({ number, time }, index) => {
    const before = pushes[index - 1];

    if (before === undefined || time - before.time >= WITHIN) {
      return [];
    }

    return [
      `requests ${before.number} and ${number} are ${time - before.time} minutes apart`,
    ];
  });
};
