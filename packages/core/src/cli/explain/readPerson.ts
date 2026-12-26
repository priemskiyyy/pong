import { isRecord } from "src/engine/values/isRecord";

/** What was typed, if it is a number, an object or a quoted text. `12e4` and `null` are not: nobody writes the number 120000 like that, and nobody has the id null. */
const readJson = (id: string): unknown[] => {
  try {
    const value: unknown = JSON.parse(id);

    if (typeof value === "number" && `${value}` !== id) {
      return [];
    }

    if (
      typeof value === "number" ||
      typeof value === "string" ||
      isRecord(value)
    ) {
      return [value];
    }

    return [];
  } catch {
    return [];
  }
};

/** `user:bob`. The id can be a number or an object as well, and only the database knows which, so both are asked for. */
export const readPerson = (text: string) => {
  const [who = "", ...rest] = text.split(":");
  const id = rest.join(":");

  return { who, ids: [...readJson(id), id] };
};
