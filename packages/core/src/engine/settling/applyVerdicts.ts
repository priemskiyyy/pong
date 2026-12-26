import { assertUnreachable } from "src/engine/values/assertUnreachable";
import type { Change } from "src/types/internal/Change";
import type { Environment } from "src/types/internal/Environment";
import type { Lease } from "src/types/internal/Lease";
import type { Member } from "src/types/internal/Member";
import type { Prepared } from "src/types/internal/Prepared";
import type { StoredOutcome } from "src/types/internal/StoredOutcome";
import type { StoredDelivery } from "src/types/StoredDelivery";

type Waits = StoredDelivery["waits"];

type Waiting = { message: Member; until: number; waits: Waits };

const REASONS: Waits["for"][] = ["time", "channel", "line"];

const isUnneeded = (outcome: StoredOutcome | undefined) =>
  outcome?.status === "skipped" && outcome.reason === "not-needed";

/** One delivery for those that wait for the same thing, so that nothing wakes the others too early. */
const collect = (delivery: StoredDelivery, waiting: Waiting[]) => {
  const [first] = waiting;

  if (first === undefined) {
    return [];
  }

  const collected: StoredDelivery = {
    ...delivery,
    messages: waiting.map(({ message }) => message),
    waits: first.waits,
    due: Math.min(...waiting.map(({ until }) => until)),
    lifecycle: { state: "pending" },
  };

  return [collected];
};

/** What becomes of a delivery after everything was asked. Who is missing just leaves it. Those that may go leave together. Those that wait get a delivery of their own, and so do those that are not needed: a bounce of the other channel can still wake them. */
export const applyVerdicts = (
  delivery: StoredDelivery,
  { verdicts, ready }: Prepared,
  { ids, lease }: { ids: Environment["ids"]; lease: Lease },
): Change => {
  const outcomes: Change["outcomes"] = new Map();
  const going: Member[] = [];
  const waiting: Waiting[] = [];

  for (const message of delivery.messages) {
    const verdict = verdicts.get(message.id);

    if (verdict === undefined || verdict.status === "missing") {
      continue;
    }

    if (verdict.status === "go") {
      going.push(message);
    } else if (verdict.status === "wait") {
      const { waits, hasThrown } = verdict;
      const until = Math.min(verdict.until, message.expires);
      const threw = hasThrown ? message.threw + 1 : message.threw;

      waiting.push({ message: { ...message, threw }, until, waits });
      outcomes.set(message.id, { status: "pending", until });
    } else if (verdict.status === "end") {
      outcomes.set(message.id, verdict.outcome);
    } else {
      assertUnreachable(verdict);
    }
  }

  const unneeded = delivery.messages.filter(({ id }) =>
    isUnneeded(outcomes.get(id)),
  );

  const parts: StoredDelivery[] = [];
  const outside: StoredDelivery = { ...delivery, waits: { for: "time" } };

  if (ready !== null) {
    parts.push({
      ...outside,
      messages: going,
      copy: ready.copy,
      lifecycle: {
        state: "sending",
        lease,
        request: ready.request,
        doubt: null,
      },
    });
  }

  for (const reason of REASONS) {
    parts.push(
      ...collect(
        delivery,
        waiting.filter(({ waits }) => waits.for === reason),
      ),
    );
  }

  if (unneeded.length > 0) {
    parts.push({
      ...outside,
      messages: unneeded,
      lifecycle: { state: "done", left: null, receipts: [], asks: null },
    });
  }

  const [first, ...others] = parts;

  if (first === undefined) {
    return { deliveries: [], outcomes };
  }

  return {
    deliveries: [
      { ...first, id: delivery.id },
      ...others.map((other) => ({ ...other, id: ids.create() })),
    ],
    outcomes,
  };
};
