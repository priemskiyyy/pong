import { settle } from "src/engine/settling/settle";
import type { BatchLifecycle } from "src/types/internal/BatchLifecycle";
import type { Change } from "src/types/internal/Change";
import type { Result } from "src/types/internal/Result";
import type { StoredRequest } from "src/types/internal/StoredRequest";
import type { StoredDelivery } from "src/types/StoredDelivery";

const UNKNOWN: Result = { status: "doubt", reason: "crashed" };

/** What became of a batch decides what becomes of each of its members. */
export const settleMember = (
  delivery: StoredDelivery,
  request: StoredRequest,
  batch: Extract<BatchLifecycle, { state: "doubtful" | "answered" }> | null,
  now: number,
): Change => {
  if (batch?.state === "doubtful") {
    const { due, doubt } = batch;

    return {
      deliveries: [
        { ...delivery, due, lifecycle: { state: "doubtful", request, doubt } },
      ],
      outcomes: new Map(
        delivery.messages.map(({ id }) => [
          id,
          { status: "pending", until: due },
        ]),
      ),
    };
  }

  const answer = batch?.answers.find((one) => one.delivery === delivery.id);

  // It is over, so nobody asks again, whatever the provider remembers.
  return settle(delivery, { request, doubt: null }, answer?.result ?? UNKNOWN, {
    remembers: null,
    now,
  });
};
