import type { Json } from "src/types/internal/Json";

const GAP = /\bundefined\b|\bNaN\b|\[object \w+\]|Invalid Date/;

/** What a missing value leaves behind in a text, or nothing. */
export const findGap = (content: Json): string | null => {
  if (typeof content === "string") {
    return GAP.exec(content)?.[0] ?? null;
  }

  if (content === null || typeof content !== "object") {
    return null;
  }

  for (const inner of Object.values(content)) {
    const gap = findGap(inner);

    if (gap !== null) {
      return gap;
    }
  }

  return null;
};
