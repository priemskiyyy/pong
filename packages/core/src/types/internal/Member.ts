import type { StoredDelivery } from "src/types/StoredDelivery";

/** One message in a delivery. */
export type Member = StoredDelivery["messages"][number];
