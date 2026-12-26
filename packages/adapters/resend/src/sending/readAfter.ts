import type { Duration } from "@priemskiyyy/pong";

/** How long Resend wants to be left alone, in seconds. Mostly it does not say. */
export const readAfter = (
  headers: { [name: string]: string } | null,
): Duration | undefined => {
  const seconds = Number.parseInt(headers?.["retry-after"] ?? "", 10);

  if (Number.isNaN(seconds)) {
    return undefined;
  }

  return `${seconds}s`;
};
