import type { Result } from "src/types/internal/Result";

/** What came of a batch for one of its members. */
export type BatchAnswer = { delivery: string; result: Result };
