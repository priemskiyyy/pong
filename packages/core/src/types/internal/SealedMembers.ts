import type { BatchAttempt } from "src/types/internal/BatchAttempt";
import type { BatchMember } from "src/types/internal/BatchMember";

/** A batch right before it goes out, with everybody who is in it. */
export type SealedMembers = { attempt: BatchAttempt; members: BatchMember[] };
