import { isRecord } from "src/engine/values/isRecord";
import type { Denial } from "src/types/internal/Denial";
import type { Permission } from "src/types/internal/Permission";
import type { Values } from "src/types/internal/Values";
import type { Verdict } from "src/types/internal/Verdict";

type Doubt = Extract<Permission, { status: "unknown" }>;
type Reading<Because extends string, Read> = {
  [Name in Because]: (answer: Values) => Read;
};

const isTexts = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.every((one: unknown) => typeof one === "string");

const DENIALS = new Map<unknown, (answer: Values) => Denial | null>(
  Object.entries({
    role: ({ needs }) => {
      if (!isTexts(needs)) {
        return null;
      }

      return { status: "no", because: "role", needs };
    },
    row: () => ({ status: "no", because: "row" }),
    never: ({ rule }) => {
      if (typeof rule !== "string") {
        return null;
      }

      return { status: "no", because: "never", rule };
    },
    field: ({ fields }) => {
      if (!isTexts(fields)) {
        return null;
      }

      return { status: "no", because: "field", fields };
    },
  } satisfies Reading<Denial["because"], Denial | null>),
);

const DOUBTS = new Map<unknown, (answer: Values) => string>(
  Object.entries({
    rights: () => "the rights of this person are not loaded",
    fields: ({ fields }) =>
      `it was asked about something without ${isTexts(fields) ? fields.join(" and ") : "a field"}`,
  } satisfies Reading<Doubt["because"], string>),
);

/** What `access` said. Only a yes lets it through, and whatever is no answer is a no. Not to know is neither: it throws, and what throws is tried again. */
export const judgeAccess = (answer: unknown): Verdict => {
  if (answer === true) {
    return { status: "go" };
  }

  if (isRecord(answer)) {
    const { status, because } = answer;

    if (status === "yes") {
      return { status: "go" };
    }

    if (status === "unknown") {
      const doubt = DOUBTS.get(because)?.(answer) ?? "it does not say why";

      throw new Error(`access does not know: ${doubt}`, { cause: answer });
    }

    const decision = DENIALS.get(because)?.(answer) ?? null;

    if (status === "no" && decision !== null) {
      return {
        status: "end",
        outcome: { status: "dropped", by: "access", decision },
      };
    }
  }

  return { status: "end", outcome: { status: "dropped", by: "access" } };
};
