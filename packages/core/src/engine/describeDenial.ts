import { assertUnreachable } from "src/engine/values/assertUnreachable";
import type { Denial } from "src/types/internal/Denial";

/** Why `access` said no, for the timeline, the page and the command. */
export const describeDenial = (denial: Denial) => {
  if (denial.because === "role") {
    const { needs } = denial;

    if (needs.length === 0) {
      return "no role allows it";
    }

    return `it takes the role ${needs.join(" or ")}`;
  }

  if (denial.because === "row") {
    return "their role does not allow it for this one";
  }

  if (denial.because === "never") {
    return `the rule "${denial.rule}" forbids it`;
  }

  if (denial.because === "field") {
    return `it has ${denial.fields.join(" and ")} in it`;
  }

  return assertUnreachable(denial);
};
