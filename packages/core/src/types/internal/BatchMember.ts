import type { Body } from "src/types/internal/Body";
import type { StoredRequest } from "src/types/internal/StoredRequest";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** One delivery of a batch, with what it says. */
export type BatchMember = {
  delivery: StoredDelivery;
  request: StoredRequest;
  /** `null` if this server cannot open it. */
  body: Body | null;
};
