import type { Kind, StoredDelivery } from "@priemskiyyy/pong";
import { isRecord } from "src/rows/isRecord";
import { openRow } from "src/rows/openRow";
import { toLifecycle } from "src/rows/toLifecycle";
import { toWaits } from "src/rows/toWaits";

const isKind = (value: unknown): value is Kind =>
  value === "urgent" || value === "activity" || value === "news";

const isMembers = (value: unknown): value is StoredDelivery["messages"] =>
  Array.isArray(value);

const isCopy = (value: unknown): value is NonNullable<StoredDelivery["copy"]> =>
  isRecord(value);

export const toDelivery = (row: unknown): StoredDelivery => {
  const opened = openRow(row);
  const { text, number, time, json, orNull } = opened;

  return {
    id: text("id"),
    notification: { name: text("name"), kind: json("kind", isKind) },
    channel: text("channel"),
    person: text("person"),
    group: orNull("group_key", text),
    unless: orNull("unless_channel", text),
    start: time("start_at"),
    due: time("due_at"),
    waits: toWaits(opened),
    tries: number("tries"),
    lifecycle: toLifecycle(opened),
    messages: json("messages", isMembers),
    copy: orNull("copy", (column) => json(column, isCopy)),
  };
};
