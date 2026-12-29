import { describeDenial } from "src/engine/describeDenial";
import { assertUnreachable } from "src/engine/values/assertUnreachable";
import type { Outcome } from "src/types/Outcome";

type Ended<Status extends Outcome["status"]> = Extract<
  Outcome,
  { status: Status }
>;

const DROPPED = new Map<string, string>(
  Object.entries({
    access: "they are not allowed to see it",
    relevant: "it is not relevant any more",
    gone: "what it was about does not exist any more",
    expired: "it came too late to be useful",
    seen: "they have seen it already",
    cancelled: "somebody cancelled it",
  } satisfies { [By in Ended<"dropped">["by"]]: string }),
);

/** The plugins that come with Pong. */
const PLUGINS = new Map([
  ["consent", "they have not agreed to it (consent)"],
  ["preferences", "they have switched it off (preferences)"],
  ["limits", "they got too many already (limits)"],
]);

const SKIPPED = {
  "no-address": "they have no address for it",
  "not-needed": "another channel was enough",
  "not-live": "only a few people get something in this mode",
} satisfies { [Reason in Ended<"skipped">["reason"]]: string };

const FAILED = {
  refused: "the provider refused it",
  "address-gone": "the address is dead",
  unwanted: "they had told the provider that they want no more of it",
  complained: "they complained about it",
  threw: "your own code threw until it was too late",
  outdated: "what was stored does not fit your code any more",
} satisfies { [Reason in Ended<"failed">["reason"]]: string };

const UNKNOWN = {
  timeout: "the provider gave no answer",
  crashed: "the answer was lost",
} satisfies { [Reason in Ended<"indeterminate">["reason"]]: string };

/** What became of something, as one line of the page. */
export const describeOutcome = (outcome: Outcome<string>) => {
  if (outcome.status === "dropped") {
    const { by } = outcome;
    const words = DROPPED.get(by) ?? PLUGINS.get(by) ?? `${by} stopped it`;

    if ("decision" in outcome) {
      return `Not sent: ${words}, because ${describeDenial(outcome.decision)}`;
    }

    return `Not sent: ${words}`;
  }

  if (outcome.status === "skipped") {
    return `Not sent: ${SKIPPED[outcome.reason]}`;
  }

  if (outcome.status === "failed") {
    return `Failed: ${FAILED[outcome.reason]}`;
  }

  if (outcome.status === "indeterminate") {
    return `Nobody knows if it arrived: ${UNKNOWN[outcome.reason]}`;
  }

  if (outcome.status === "pending") {
    return "It waits";
  }

  if (outcome.status === "submitted") {
    return "The provider has it";
  }

  if (outcome.status === "delivered") {
    return "It arrived";
  }

  return assertUnreachable(outcome);
};
