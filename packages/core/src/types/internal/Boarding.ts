import type { Prepared } from "src/types/internal/Prepared";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** Somebody took it and asked everything, and it may go. */
export type Boarding = { taken: StoredDelivery; prepared: Prepared };
