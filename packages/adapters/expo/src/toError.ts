import type { readFailure } from "src/readFailure";

/** What somebody hears about a request that failed. */
export const toError = ({
  status,
  code,
  reason,
  hasLeft,
}: ReturnType<typeof readFailure>) => {
  if (!hasLeft && reason === null) {
    return new Error(
      "Expo cannot be asked, because the access token has characters that make no sense",
    );
  }

  if (!hasLeft) {
    return new Error(`Expo cannot be reached: ${reason}`);
  }

  if (status === null) {
    return new Error(`Expo: ${reason ?? "an answer that makes no sense"}`);
  }

  return new Error(`Expo: ${code ?? "no code"}, status ${status}`);
};
