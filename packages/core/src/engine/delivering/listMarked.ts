import { UNKNOWN } from "src/engine/delivering/UNKNOWN";
import { isList } from "src/engine/values/isList";
import { isRecord } from "src/engine/values/isRecord";

/** The same data once for each of its objects, and only that one has a field that no schema knows. */
export const listMarked = (data: unknown): unknown[] => {
  if (isList(data)) {
    return data.flatMap((item, index) =>
      listMarked(item).map((marked) => {
        const copy = [...data];

        copy[index] = marked;

        return copy;
      }),
    );
  }

  if (!isRecord(data)) {
    return [];
  }

  const inside = Object.entries(data).flatMap(([key, inner]) =>
    listMarked(inner).map((marked) => ({ ...data, [key]: marked })),
  );

  return [{ ...data, ...UNKNOWN }, ...inside];
};
