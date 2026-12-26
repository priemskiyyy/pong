import type { StoredDelivery } from "src/types/StoredDelivery";

/** It waits, or somebody only prepares it. Until it is `sending`, it has certainly not left. */
export const isUnsent = ({ lifecycle }: StoredDelivery) =>
  lifecycle.state === "pending" || lifecycle.state === "claimed";
