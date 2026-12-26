import type { Doubt } from "src/types/internal/Doubt";
import type { Lease } from "src/types/internal/Lease";
import type { StoredRequest } from "src/types/internal/StoredRequest";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** A delivery that is about to be handed to its provider. */
export type Attempt = {
  delivery: StoredDelivery;
  lease: Lease;
  request: StoredRequest;
  doubt: Doubt | null;
};
