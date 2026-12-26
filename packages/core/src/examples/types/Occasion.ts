import type { Example } from "src/types/internal/Example";
import type { Going } from "src/types/internal/Going";

/** One example alone, or several of a group together. */
export type Occasion = { label: string; example: Example } & (
  | { status: "valid"; going: [Going, ...Going[]] }
  | { status: "invalid"; error: unknown }
);
