import { countLives } from "src/races/laws/countLives";
import { listSameKey } from "src/races/laws/listSameKey";
import { toHonest } from "src/races/laws/toHonest";
import type { Snapshot } from "src/races/types/Snapshot";

/** Laws 11 and 12: everything ends, and what `explain()` says is what the provider said. What it may have taken is never "dropped". */
export const findLies = (snapshot: Snapshot) => {
  const hasSlept = snapshot.jobs.some(
    ({ action }) => action.type === "work" && action.nap !== null,
  );

  return snapshot.outcomes.flatMap(({ id, channel, outcome }) => {
    // Nobody can see from outside which of two lives a request was about.
    if (countLives(snapshot, id) > 1) {
      return [];
    }

    const requests = snapshot.requests.filter(
      (one) => one.channel === channel && one.ids.includes(id),
    );

    // A provider that refuses a key has never taken it.
    const canHaveIt = requests.some(
      (request) =>
        request.answer !== "busy" &&
        listSameKey(snapshot, request).every(
          ({ answer }) => answer !== "refused",
        ),
    );

    if (outcome.startsWith("dropped") && canHaveIt) {
      return [`${id} on ${channel} is "${outcome}", and may have arrived`];
    }

    if (!snapshot.isOver) {
      return [];
    }

    if (
      toHonest(requests, { hasSlept }).some((honest) => honest.test(outcome))
    ) {
      return [];
    }

    const answers = requests.map(({ answer }) => answer).join(", ");

    return [`${id} on ${channel} ended "${outcome}" after: ${answers}`];
  });
};
