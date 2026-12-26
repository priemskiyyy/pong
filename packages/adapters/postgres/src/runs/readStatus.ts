import type { Answer } from "@priemskiyyy/pong";

/** What the provider of a run said about one message. Whatever is not here means that nobody knows. */
export const readStatus = (status: number): Answer => {
  if (status === 200) {
    return { status: "submitted" };
  }

  if (status === 422) {
    return { status: "rejected", reason: "refused" };
  }

  if (status === 429) {
    return { status: "busy" };
  }

  throw new Error(`The provider answered ${status}`);
};
