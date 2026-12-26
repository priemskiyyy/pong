import type { readFailure } from "src/readFailure";

/** What a failed request says about its pushes. `busy`: Expo took nothing, and somebody has to do something about it. `unknown`: Expo may have taken them, and has no key that would make a second try safe. */
export const judgeFailure = ({
  status,
  hasLeft,
}: Pick<ReturnType<typeof readFailure>, "status" | "hasLeft">) => {
  if (status === 429) {
    return "too fast";
  }

  // The access token is wrong, or nothing left.
  if (status === 401 || status === 403 || !hasLeft) {
    return "busy";
  }

  // 408: it began to read the request.
  if (status !== null && status >= 400 && status < 500 && status !== 408) {
    return "refused";
  }

  return "unknown";
};
