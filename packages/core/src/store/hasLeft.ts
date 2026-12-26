import type { StoredDelivery } from "src/types/StoredDelivery";

/** A delivery that was not needed ends, too, and never leaves. */
export const hasLeft = ({ lifecycle }: StoredDelivery, after = -Infinity) =>
  lifecycle.state === "done" &&
  lifecycle.left !== null &&
  lifecycle.left > after;
