import { UNKNOWN } from "src/engine/delivering/UNKNOWN";
import { isList } from "src/engine/values/isList";
import { isRecord } from "src/engine/values/isRecord";

/** The same data, and in every object of it a field that no schema knows. */
export const markUnknown = (data: unknown): unknown => {
  if (isList(data)) {
    return data.map(markUnknown);
  }

  if (!isRecord(data)) {
    return data;
  }

  const marked = Object.entries(data).map(([key, inner]) => [
    key,
    markUnknown(inner),
  ]);

  return { ...Object.fromEntries(marked), ...UNKNOWN };
};
