import { isBounce } from "src/oracles/models/isBounce";
import { isComplaint } from "src/oracles/models/isComplaint";
import { assertUnreachable } from "src/engine/values/assertUnreachable";
import { findMorning } from "src/oracles/models/findMorning";
import { findRequests } from "src/oracles/models/findRequests";
import { findStop } from "src/oracles/models/findStop";
import { findTickets } from "src/oracles/models/findTickets";
import { isDoubt } from "src/oracles/models/isDoubt";
import { RULES } from "src/oracles/models/RULES";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { Life } from "src/oracles/types/Life";
import type { PastWorld } from "src/oracles/types/PastWorld";

const HOUR = 60;
const REMEMBERED = 0.9 * 24 * HOUR;

/** What the last answer of a provider leaves as an outcome, together with everything that it told later. If it is not the end, something else may have ended it after that. */
export const listAnswers = (
  past: PastWorld,
  life: Life,
  channel: ChannelName,
): { may: string[]; isEnd: boolean } => {
  const requests = findRequests(past, life, channel);
  const last = requests.at(-1);

  if (last === undefined) {
    return { may: [], isEnd: false };
  }

  if (last.answer === "submitted") {
    const told = past.log.confirmed.flatMap(({ request, status }) => {
      if (request !== last.number) {
        return [];
      }

      return [status];
    });

    // Some providers say "delivered" about what bounced. The bounce is what counts.
    const bounce = told.filter(isBounce).at(-1);
    const hasComplained = told.some(isComplaint);

    if (bounce !== undefined) {
      return {
        may: [`failed: ${hasComplained ? "unwanted" : bounce}`],
        isEnd: true,
      };
    }

    if (hasComplained) {
      return { may: ["failed: complained"], isEnd: true };
    }

    const outcome = told.length === 0 ? "submitted" : "delivered";

    return { may: [outcome], isEnd: true };
  }

  if (
    last.answer === "refused" ||
    last.answer === "address-gone" ||
    last.answer === "unwanted"
  ) {
    const stop = findStop(requests, last, life);

    return {
      may: [stop === null ? `failed: ${last.answer}` : `dropped: ${stop}`],
      isEnd: true,
    };
  }

  if (
    last.answer !== "busy" &&
    last.answer !== "timeout" &&
    last.answer !== "crash"
  ) {
    return assertUnreachable(last.answer);
  }

  const same = requests.filter(({ key }) => key === last.key);
  const [first = last] = same;

  // Nobody waits longer than an hour before the next try.
  const next = last.time + HOUR;
  const isUseful = next < last.expires;

  if (same.some(isDoubt)) {
    const isOver =
      channel !== "email" ||
      !isUseful ||
      next >= first.time + REMEMBERED ||
      findTickets(life, channel, past.events.length).length === 0;

    if (!isOver) {
      return { may: [], isEnd: true };
    }

    return {
      may: ["indeterminate: timeout", "indeterminate: crashed"],
      isEnd: true,
    };
  }

  const isLoud =
    channel !== "email" && RULES[life.letter.notification].kind !== "urgent";

  const later = isLoud ? findMorning(life.letter.person, next) : next;

  return {
    may: later < last.expires ? [] : ["dropped: expired"],
    isEnd: false,
  };
};
