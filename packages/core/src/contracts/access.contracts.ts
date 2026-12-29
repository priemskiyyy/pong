import { note } from "src/contracts/note.fixture";
import type { Outcome } from "src/index";
import { notification } from "src/sample/pong";
import { expectTypeOf } from "vitest";

type Decision =
  | { status: "yes" }
  | { status: "no"; because: "role"; needs: ("editor" | "owner")[] }
  | { status: "no"; because: "row" }
  | { status: "no"; because: "never"; rule: "closed" }
  | { status: "no"; because: "field"; fields: "note"[] }
  | { status: "unknown"; because: "rights" }
  | { status: "unknown"; because: "fields"; fields: "owner"[] };

declare const decision: Decision;

/** Yes or no, or a decision with its reason, and nothing that only looks like one. */
export const verifyAccess = () => {
  notification({
    ...note,
    channels: { push: "now" },
    access: () => decision,
  });

  notification({
    ...note,
    channels: { push: "now" },
    access: async () => decision,
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error a word that nobody knows
    access: () => ({ status: "maybe" }),
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error a no says why
    access: () => ({ status: "no" }),
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error what is still true is yes or no, and nobody's right
    relevant: () => decision,
  });
};

/** What the history keeps of it. */
export const verifyDecision = (outcome: Outcome<"limits">) => {
  if (!("decision" in outcome)) {
    return null;
  }

  expectTypeOf(outcome.by).toEqualTypeOf<"access">();
  expectTypeOf(outcome.decision.status).toEqualTypeOf<"no">();

  return outcome.decision.because;
};
