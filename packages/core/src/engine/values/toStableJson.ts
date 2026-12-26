import type { Json } from "src/types/internal/Json";

/** The same text for the same value, in whatever order its fields were written. */
export const toStableJson = (value: Json): string => {
  if (Array.isArray(value)) {
    return `[${value.map(toStableJson).join(",")}]`;
  }

  if (typeof value !== "object" || value === null) {
    return JSON.stringify(value);
  }

  const fields = Object.entries(value)
    .map(([key, inner]) => `${JSON.stringify(key)}:${toStableJson(inner)}`)
    .sort();

  return `{${fields.join(",")}}`;
};
