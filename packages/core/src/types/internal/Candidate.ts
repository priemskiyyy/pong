import type { BatchMember } from "src/types/internal/BatchMember";
import type { Told } from "src/types/internal/Told";

/** One that may go with a batch, if nothing about it changes until everybody is looked at. */
export type Candidate = {
  member: BatchMember;
  preference: Told["preference"];
};
