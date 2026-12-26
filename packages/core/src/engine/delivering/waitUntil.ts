import type { Verdict } from "src/types/internal/Verdict";

type Waiting = Extract<Verdict, { status: "wait" }>;

export const waitUntil = (
  until: number,
  {
    waits = { for: "time" },
    hasThrown = false,
    by = null,
  }: Partial<Pick<Waiting, "waits" | "hasThrown" | "by">> = {},
): Waiting => ({ status: "wait", until, waits, hasThrown, by });
