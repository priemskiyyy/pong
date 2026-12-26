import { isRecord } from "src/rows/isRecord";

const listRows = (result: unknown): unknown[] => {
  if (Array.isArray(result)) {
    return result;
  }

  // pg answers with an object, and so does Drizzle over most drivers.
  if (isRecord(result) && Array.isArray(result.rows)) {
    return result.rows;
  }

  throw new TypeError("The database answered without rows");
};

/** Every row is one text of JSON, so that no setting of a driver changes what comes back. Some even give its column another name. */
export const readRows = (result: unknown): unknown[] =>
  listRows(result).map((found) => {
    const [text] = isRecord(found) ? Object.values(found) : [];

    if (typeof text !== "string") {
      throw new TypeError("The database answered a row that is no JSON");
    }

    const row: unknown = JSON.parse(text);

    return row;
  });
