import type { StoredDelivery } from "src/types/StoredDelivery";

/** Did somebody not see or cancel all of it meanwhile? */
export const isWaitedFor = ({ messages }: StoredDelivery) =>
  messages.some(({ stopped }) => stopped === null);
