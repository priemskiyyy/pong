import type { StoredMessage } from "@priemskiyyy/pong";
import { isRecord } from "src/rows/isRecord";
import { openRow } from "src/rows/openRow";

const isData = (value: unknown): value is NonNullable<StoredMessage["data"]> =>
  isRecord(value);

export const toMessage = (row: unknown): StoredMessage => {
  const { text, time, json, orNull } = openRow(row);

  return {
    id: text("id"),
    name: text("name"),
    person: text("person"),
    key: orNull("key", text),
    data: orNull("data", (column) => json(column, isData)),
    group: orNull("group_key", text),
    sent: time("sent_at"),
    seen: orNull("seen_at", time),
    trace: orNull("trace", text),
  };
};
