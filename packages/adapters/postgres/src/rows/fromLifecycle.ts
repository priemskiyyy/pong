import { assertUnreachable } from "src/rows/assertUnreachable";
import { toTime } from "src/rows/toTime";
import { toTimeOrNull } from "src/rows/toTimeOrNull";
import type { Lifecycle } from "src/types/internal/Lifecycle";

const EMPTY = {
  lease_id: null,
  lease_until: null,
  request: null,
  doubt: null,
  left_at: null,
  receipts: null,
  asks_at: null,
};

/** Every column of a state, also those that this one does not use. */
export const fromLifecycle = (lifecycle: Lifecycle) => {
  const { state } = lifecycle;

  if (state === "pending") {
    return { ...EMPTY, state };
  }

  if (state === "claimed") {
    const { id, until } = lifecycle.lease;

    return { ...EMPTY, state, lease_id: id, lease_until: toTime(until) };
  }

  if (state === "sending") {
    const { lease, request, doubt } = lifecycle;

    return {
      ...EMPTY,
      state,
      lease_id: lease.id,
      lease_until: toTime(lease.until),
      request,
      doubt,
    };
  }

  if (state === "doubtful") {
    const { request, doubt } = lifecycle;

    return { ...EMPTY, state, request, doubt };
  }

  if (state === "done") {
    const { left, receipts, asks } = lifecycle;

    return {
      ...EMPTY,
      state,
      left_at: toTimeOrNull(left),
      receipts: receipts.length === 0 ? null : receipts,
      asks_at: toTimeOrNull(asks),
    };
  }

  return assertUnreachable(state);
};
