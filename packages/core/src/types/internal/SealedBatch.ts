import type { BatchAnswer } from "src/types/internal/BatchAnswer";

/** The members of a batch, in the order in which the provider got them. From here on, nobody joins and nobody leaves. */
export type SealedBatch = {
  members: string[];
  /** What the provider said for certain about some of them, while others are still open. A "no" is only there until the same batch goes out again. */
  answers: BatchAnswer[];
  /** When the provider first heard its key. */
  began: number;
  /** The first of its members to expire ends it for all. */
  expires: number;
  /** How often nobody knew if it arrived. */
  tries: number;
};
