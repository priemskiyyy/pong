import { addAnswers } from "src/engine/batching/addAnswers";
import { replaceRefusals } from "src/engine/batching/replaceRefusals";
import { toFinalDoubt } from "src/engine/batching/toFinalDoubt";
import { getPause } from "src/engine/settling/getPause";
import { isRemembered } from "src/engine/settling/isRemembered";
import { findLongest } from "src/engine/values/findLongest";
import type { BatchLifecycle } from "src/types/internal/BatchLifecycle";
import type { Doubt } from "src/types/internal/Doubt";
import type { Result } from "src/types/internal/Result";
import type { SealedBatch } from "src/types/internal/SealedBatch";

/** Does somebody have to ask again? Only the whole batch can be repeated, so a doubt about one of them is enough, and so is one that is busy after a doubt. */
const findDoubt = (results: Result[], doubt: Doubt | null) => {
  const unknown = results.find(({ status }) => status === "doubt");

  if (unknown?.status === "doubt") {
    return unknown.reason;
  }

  if (results.some(({ status }) => status === "busy")) {
    return doubt;
  }

  return null;
};

/** What the results for its members mean for the whole batch: it is over, or exactly the same goes out again. */
export const judgeBatch = (
  before: { sealed: SealedBatch; doubt: Doubt | null },
  results: Result[],
  { remembers, now }: { remembers: number | null; now: number },
): Extract<BatchLifecycle, { state: "doubtful" | "answered" }> => {
  const { doubt } = before;
  const sealed = replaceRefusals(addAnswers(before.sealed, results), results);

  const known = new Map(sealed.answers.map((one) => [one.delivery, one]));

  const isSettled = sealed.members.every((member) => known.has(member));

  const open = isSettled ? null : findDoubt(results, doubt);

  const pauses = results.flatMap((result) => {
    if (result.status !== "busy") {
      return [];
    }

    return [result.after];
  });

  const due = now + getPause(findLongest(pauses), sealed.tries);

  if (open !== null && isRemembered(sealed, remembers, due)) {
    return {
      state: "doubtful",
      sealed: { ...sealed, tries: sealed.tries + 1 },
      due,
      doubt: open,
    };
  }

  return {
    state: "answered",
    answers: sealed.members.map((delivery, index) => {
      const result = toFinalDoubt(
        results[index] ?? { status: "doubt", reason: "crashed" },
        doubt,
      );

      return known.get(delivery) ?? { delivery, result };
    }),
  };
};
