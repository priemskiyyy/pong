/** Reads back what this store has written itself. */
export function parseRow<Row>(value: unknown): Row;

export function parseRow(value: unknown): unknown {
  if (typeof value !== "string") {
    return value;
  }

  const row: unknown = JSON.parse(value);

  return row;
}
