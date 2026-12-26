import { isWaitedFor } from "src/engine/isWaitedFor";
import { getNamed } from "src/engine/settling/getNamed";
import { getPause } from "src/engine/settling/getPause";
import { isRemembered } from "src/engine/settling/isRemembered";
import { assertUnreachable } from "src/engine/values/assertUnreachable";
import type { Change } from "src/types/internal/Change";
import type { Doubt } from "src/types/internal/Doubt";
import type { EndedOutcome } from "src/types/internal/EndedOutcome";
import type { Member } from "src/types/internal/Member";
import type { Receipt } from "src/types/internal/Receipt";
import type { Result } from "src/types/internal/Result";
import type { StoredOutcome } from "src/types/internal/StoredOutcome";
import type { StoredRequest } from "src/types/internal/StoredRequest";
import type { StoredDelivery } from "src/types/StoredDelivery";

const NOTHING = { receipts: [], asks: null };

/** What came of a request decides what becomes of its delivery. This is the only place where that is written down. */
export const settle = (
  delivery: StoredDelivery,
  { request, doubt }: { request: StoredRequest; doubt: Doubt | null },
  result: Result,
  { remembers, now }: { remembers: number | null; now: number },
): Change => {
  const { tries, messages } = delivery;

  const decideEach = (
    getOutcome: (message: Member) => StoredOutcome,
  ): Change["outcomes"] =>
    new Map(messages.map((message) => [message.id, getOutcome(message)]));

  /** It certainly did not arrive, so whoever was not waiting for it any more got what they wanted. */
  const getUnsent = (outcome: EndedOutcome) =>
    decideEach(({ stopped }) => {
      if (stopped === null) {
        return outcome;
      }

      return { status: "dropped", by: stopped };
    });

  const leave = (
    { receipts, asks }: { receipts: Receipt[]; asks: number | null },
    outcome: EndedOutcome,
  ): Change => ({
    deliveries: [
      { ...delivery, lifecycle: { state: "done", left: now, receipts, asks } },
    ],
    outcomes: decideEach(() => outcome),
  });

  const doubtAgain = (reason: Doubt, after: number | null): Change => {
    // What was busy before says nothing about how often nobody heard back. The key is only remembered for a while.
    const doubts = doubt === null ? 0 : tries;
    const next = now + getPause(after, doubts);

    if (!isWaitedFor(delivery) || !isRemembered(request, remembers, next)) {
      return leave(NOTHING, { status: "indeterminate", reason });
    }

    return {
      deliveries: [
        {
          ...delivery,
          due: next,
          tries: doubts + 1,
          lifecycle: { state: "doubtful", request, doubt: reason },
        },
      ],
      outcomes: decideEach(() => ({ status: "pending", until: next })),
    };
  };

  if (result.status === "submitted") {
    const { receipts, asks } = result;

    return leave(
      { receipts, asks: asks === null ? null : now + asks },
      { status: "submitted", id: getNamed(receipts) },
    );
  }

  if (result.status === "rejected") {
    return {
      deliveries: [],
      outcomes: getUnsent({ status: "failed", reason: result.reason }),
    };
  }

  if (result.status === "doubt") {
    return doubtAgain(result.reason, null);
  }

  if (result.status === "busy") {
    // Busy says nothing about an earlier request with this key that nobody heard back from.
    if (doubt !== null) {
      return doubtAgain(doubt, result.after);
    }

    const next = now + getPause(result.after, tries);
    const waiting = messages.filter(({ stopped }) => stopped === null);

    const outcomes = decideEach(({ expires, stopped }) => {
      if (stopped !== null) {
        return { status: "dropped", by: stopped };
      }

      return { status: "pending", until: Math.min(next, expires) };
    });

    if (waiting.length === 0) {
      return { deliveries: [], outcomes };
    }

    return {
      deliveries: [
        {
          ...delivery,
          messages: waiting,
          due: Math.min(next, Math.max(...waiting.map((one) => one.expires))),
          tries: tries + 1,
          lifecycle: { state: "pending" },
        },
      ],
      outcomes,
    };
  }

  return assertUnreachable(result);
};
