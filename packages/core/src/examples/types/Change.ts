import type { LockedExample } from "src/types/internal/LockedExample";

/** An example that nobody wrote, but that the schemas take, and what is different in it. */
export type Change = { label: string; example: LockedExample };
