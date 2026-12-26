import type { StoredEntry } from "@priemskiyyy/pong";
import { isRecord } from "src/rows/isRecord";
import { openRow } from "src/rows/openRow";

const isOutcome = (value: unknown): value is StoredEntry["outcome"] =>
  isRecord(value) && typeof value.status === "string";

export const toEntry = (row: unknown): StoredEntry => {
  const { text, time, json } = openRow(row);

  return {
    message: text("message"),
    channel: text("channel"),
    at: time("at"),
    outcome: json("outcome", isOutcome),
  };
};
