import type { Answered } from "src/types/internal/Answered";
import type { Result } from "src/types/internal/Result";
import type { SealedBatch } from "src/types/internal/SealedBatch";

/** Nothing went out this time, so whatever the provider said about somebody before still counts. For the others, it is this. */
export const restate = (sealed: SealedBatch, other: Result) => {
  const known = new Map(
    sealed.answers.map(({ delivery, result }) => [delivery, result]),
  );

  return sealed.members.map((member): Answered => ({
    result: known.get(member) ?? other,
    dead: [],
    isUnwanted: false,
  }));
};
