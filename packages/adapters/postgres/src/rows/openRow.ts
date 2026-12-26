import { fromTime } from "src/rows/fromTime";
import { isRecord } from "src/rows/isRecord";

/** Reads one row column by column, and refuses what is not there. A table that somebody changed by hand is noticed here, and not in the middle of a delivery. */
export const openRow = (row: unknown) => {
  if (!isRecord(row)) {
    throw new TypeError("The database answered a row without columns");
  }

  const json = <Value>(
    column: string,
    is: (value: unknown) => value is Value,
  ): Value => {
    const value = row[column];

    if (!is(value)) {
      throw new TypeError(`The column "${column}" holds what Pong never wrote`);
    }

    return value;
  };

  const text = (column: string) =>
    json(column, (value) => typeof value === "string");

  const number = (column: string) =>
    json(column, (value) => typeof value === "number");

  const flag = (column: string) =>
    json(column, (value) => typeof value === "boolean");

  const list = (column: string) =>
    json(column, (value): value is unknown[] => Array.isArray(value));

  const time = (column: string) => fromTime(text(column));

  const orNull = <Value>(column: string, read: (column: string) => Value) => {
    if (row[column] === null) {
      return null;
    }

    return read(column);
  };

  return { json, text, number, flag, list, time, orNull };
};
