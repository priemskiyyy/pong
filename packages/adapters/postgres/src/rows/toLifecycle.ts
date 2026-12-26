import { isRecord } from "src/rows/isRecord";
import type { openRow } from "src/rows/openRow";
import type { Lifecycle } from "src/types/internal/Lifecycle";

type Sending = Extract<Lifecycle, { state: "sending" }>;
type Done = Extract<Lifecycle, { state: "done" }>;

const isRequest = (value: unknown): value is Sending["request"] =>
  isRecord(value) && typeof value.key === "string";

const isReceipts = (value: unknown): value is Done["receipts"] =>
  Array.isArray(value);

const isDoubt = (value: unknown): value is "timeout" | "crashed" =>
  value === "timeout" || value === "crashed";

/** The columns of a state, put together again. */
export const toLifecycle = ({
  text,
  time,
  json,
  orNull,
}: ReturnType<typeof openRow>): Lifecycle => {
  const state = text("state");

  const readLease = () => ({
    id: text("lease_id"),
    until: time("lease_until"),
  });

  const readRequest = () => json("request", isRequest);
  const readDoubt = () => json("doubt", isDoubt);
  const readReceipts = () => json("receipts", isReceipts);

  if (state === "pending") {
    return { state };
  }

  if (state === "claimed") {
    return { state, lease: readLease() };
  }

  if (state === "sending") {
    return {
      state,
      lease: readLease(),
      request: readRequest(),
      doubt: orNull("doubt", readDoubt),
    };
  }

  if (state === "doubtful") {
    return { state, request: readRequest(), doubt: readDoubt() };
  }

  if (state === "done") {
    return {
      state,
      left: orNull("left_at", time),
      receipts: orNull("receipts", readReceipts) ?? [],
      asks: orNull("asks_at", time),
    };
  }

  throw new TypeError(`The column "state" holds "${state}"`);
};
