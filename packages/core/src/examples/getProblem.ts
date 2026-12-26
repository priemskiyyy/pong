import { describeError } from "src/engine/values/describeError";
import { findGap } from "src/examples/findGap";
import type { Shot } from "src/examples/types/Shot";

/** What is wrong with it, in one sentence, or nothing. */
export const getProblem = (shot: Shot) => {
  if (shot.status === "failed") {
    return describeError(shot.error);
  }

  const gap = findGap(shot.content);

  if (gap === null) {
    return null;
  }

  return `The words say "${gap}"`;
};
