import type { Hold } from "src/types/internal/Hold";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** Whoever has to know what the engine finds out on its way and no store keeps: a plan, and the page of `development()`. */
export type Witness = {
  /** A plugin made it wait. */
  handleHold: (hold: Hold) => void;
  /** Nobody could be asked about the person, so the engine asks again after a while. */
  handleFailure: (failure: { notification: string; error: unknown }) => void;
  /** Code of our user threw, or a provider did. */
  handleThrow: (thrown: {
    at: Date;
    delivery: StoredDelivery;
    error: unknown;
  }) => void;
  /** From now on, it may have arrived. */
  handleLeave: (delivery: StoredDelivery) => void;
};
