import { isDate } from "src/engine/values/isDate";
import { isRecord } from "src/engine/values/isRecord";
import type { Decision } from "src/types/Decision";

/** What a plugin answered. A typo is no answer, and never lets a message through. */
export const readDecision = (name: string, decision: unknown): Decision => {
  if (isRecord(decision)) {
    const { status, until } = decision;

    if (status === "go" || status === "drop") {
      return { status };
    }

    if (status === "wait" && isDate(until) && !Number.isNaN(until.getTime())) {
      return { status, until };
    }
  }

  throw new TypeError(
    `The plugin "${name}" has to answer { status: "go" }, { status: "drop" } or { status: "wait", until }`,
  );
};
