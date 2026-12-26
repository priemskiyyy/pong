import type { Json } from "src/types/internal/Json";

/** One notification on one channel for one person, as `/preview.json` has it. */
export type Listed = {
  notification: string;
  channel: string;
  to: { who: string; id: unknown; locale: string };
  example: string;
} & (
  | { status: "rendered"; content: Json }
  /** It could not be written, or it says something like `undefined`. */
  | { status: "broken"; problem: string | null }
);
