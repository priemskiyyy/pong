import { LOCK } from "src/cli/check/LOCK";
import { quoteWord } from "src/cli/check/quoteWord";
import type { Checked } from "src/cli/types/Checked";
import type { CheckStatus } from "src/cli/types/CheckStatus";
import { assertUnreachable } from "src/engine/values/assertUnreachable";

type Note = Checked[keyof Checked][number];

const listNotes = (title: string, notes: Note[]) => {
  if (notes.length === 0) {
    return [];
  }

  const lines = notes.map(
    ({ name, reason, why }) => `  ${name} (${reason}): ${why}`,
  );

  return [[title, ...lines].join("\n")];
};

const getAdvice = (
  { breaks, warnings }: Checked,
  status: Exclude<CheckStatus, "current">,
) => {
  if (status === "written") {
    return `Wrote ${LOCK}. Commit it`;
  }

  if (status === "broken") {
    const names = [...new Set(breaks.map(({ name }) => name))];

    return [
      "Nothing was written. Change it back, or let the new schema also take the old data, for example with a default.",
      `If nothing waits, or it may be lost: pong check ${names.map((name) => `--accept ${quoteWord(name)}`).join(" ")}`,
    ].join("\n");
  }

  if (status === "old" && warnings.length > 0) {
    return `If that is fine: pong check --update`;
  }

  if (status === "old") {
    return `Nothing breaks, but ${LOCK} is old. Run: pong check --update`;
  }

  return assertUnreachable(status);
};

/** What `pong check` says to a person: what would happen, and what to type next. */
export const describeChecked = (
  checked: Checked,
  { status, isFirst }: { status: CheckStatus; isFirst: boolean },
) => {
  if (status === "current") {
    return `${LOCK} is up to date, and nothing breaks`;
  }

  if (status === "old" && isFirst) {
    return `There is no ${LOCK} yet. Write it, and commit it: pong check --update`;
  }

  return [
    ...listNotes("The next deploy loses what waits:", checked.breaks),
    ...listNotes("Careful:", checked.warnings),
    ...listNotes("New:", checked.news),
    getAdvice(checked, status),
  ].join("\n\n");
};
