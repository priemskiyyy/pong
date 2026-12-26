import type { Json } from "src/types/internal/Json";

/** Which values stand where. The same one twice in a list says nothing new. */
export const describeShape = (value: Json): string => {
  if (Array.isArray(value)) {
    return `[${[...new Set(value.map(describeShape))].sort().join("|")}]`;
  }

  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  const fields = Object.entries(value)
    .map(([key, inner]) => `${JSON.stringify(key)}:${describeShape(inner)}`)
    .sort();

  return `{${fields.join(",")}}`;
};
