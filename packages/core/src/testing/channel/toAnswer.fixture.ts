import type { Said } from "src/testing/channel/provider.fixture";
import type { Answer } from "src/types/Answer";

/** What a right channel makes of the provider of these tests. */
export const toAnswer = (said: Said | undefined): Answer<"webhook"> => {
  if (said?.type === "taken") {
    return { status: "submitted", id: said.id };
  }

  if (said?.type === "busy") {
    return { status: "busy" };
  }

  return {
    status: "rejected",
    reason: said?.type === "gone" ? "address-gone" : "refused",
  };
};
