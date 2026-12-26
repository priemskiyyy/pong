import type { readFailure } from "src/readFailure";
import type { OnePush } from "src/types/internal/OnePush";

const listTokens = (details: unknown): unknown[] => {
  if (Array.isArray(details)) {
    return details;
  }

  return [];
};

/** Expo takes only the phones of one project in a request, and says which phone belongs to which. If it refused for another reason, everybody gets a request of their own. */
export const splitRefused = (
  { code, details }: ReturnType<typeof readFailure>,
  pushes: OnePush[],
): OnePush[][] => {
  const projects = Object.values(details).map(listTokens);

  const groups = projects.map((tokens) =>
    pushes.filter(({ to }) => tokens.includes(to)),
  );

  const isComplete =
    code === "PUSH_TOO_MANY_EXPERIENCE_IDS" &&
    groups.length > 1 &&
    pushes.every(
      (push) => groups.filter((group) => group.includes(push)).length === 1,
    );

  if (isComplete) {
    return groups;
  }

  return pushes.map((push) => [push]);
};
