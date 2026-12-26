import type { StoredDelivery } from "src/types/StoredDelivery";

/** What a provider got, as long as nobody knows what became of it. */
export const getRequest = ({ lifecycle }: StoredDelivery) => {
  if (lifecycle.state !== "sending" && lifecycle.state !== "doubtful") {
    return null;
  }

  return lifecycle.request;
};
