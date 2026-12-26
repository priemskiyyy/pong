import type { BatchAnswer } from "src/types/internal/BatchAnswer";
import type { Doubt } from "src/types/internal/Doubt";
import type { Lease } from "src/types/internal/Lease";
import type { SealedBatch } from "src/types/internal/SealedBatch";

/** `open` and `void`: certainly not sent. `sending` and `doubtful`: maybe. */
export type BatchLifecycle =
  /** Its members are looked at for the last time. */
  | { state: "open" }
  /** It was open for too long, so nobody may hand it over any more. */
  | { state: "void" }
  | {
      state: "sending";
      sealed: SealedBatch;
      lease: Lease;
      /** What an earlier attempt with this key left open. */
      doubt: Doubt | null;
    }
  | { state: "doubtful"; sealed: SealedBatch; due: number; doubt: Doubt }
  | { state: "answered"; answers: BatchAnswer[] };
