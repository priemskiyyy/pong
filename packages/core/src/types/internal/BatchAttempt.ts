import type { Doubt } from "src/types/internal/Doubt";
import type { Lease } from "src/types/internal/Lease";
import type { SealedBatch } from "src/types/internal/SealedBatch";

/** A batch that is about to be handed to its provider. */
export type BatchAttempt = {
  id: string;
  channel: string;
  sealed: SealedBatch;
  lease: Lease;
  doubt: Doubt | null;
};
