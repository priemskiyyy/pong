import type { Checked } from "src/cli/types/Checked";
import type { CheckStatus } from "src/cli/types/CheckStatus";
import type { Request } from "src/cli/types/Request";
import { refuse } from "src/engine/setup/refuse";

/** What becomes of the lock file. Nobody loses what waits by a habit: each name has to be accepted. */
export const getStatus = (
  { breaks, warnings, news }: Checked,
  { update, accept }: Pick<Request, "update" | "accept">,
): CheckStatus => {
  const names = [...new Set(breaks.map(({ name }) => name))];

  for (const name of accept) {
    if (!names.includes(name)) {
      refuse(
        `${name} loses nothing, so there is nothing to accept. What does: ${names.join(", ") || "nothing"}`,
      );
    }
  }

  if (names.some((name) => !accept.includes(name))) {
    return "broken";
  }

  if ([...breaks, ...warnings, ...news].length === 0) {
    return "current";
  }

  if (update || accept.length > 0) {
    return "written";
  }

  return "old";
};
