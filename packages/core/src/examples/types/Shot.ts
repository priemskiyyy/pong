import type { Json } from "src/types/internal/Json";

/** An occasion as one person would get it on one channel. */
export type Shot = { label: string } & (
  { status: "rendered"; content: Json } | { status: "failed"; error: unknown }
);
