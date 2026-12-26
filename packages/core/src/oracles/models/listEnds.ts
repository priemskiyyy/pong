import { isBounce } from "src/oracles/models/isBounce";
import { CHANNELS } from "src/oracles/CHANNELS";
import { findRequests } from "src/oracles/models/findRequests";
import { isDoubt } from "src/oracles/models/isDoubt";
import { listAnswers } from "src/oracles/models/listAnswers";
import { listReasons } from "src/oracles/models/listReasons";
import { RULES } from "src/oracles/models/RULES";
import type { Life } from "src/oracles/types/Life";
import type { PastWorld } from "src/oracles/types/PastWorld";
import type { ProviderRequest } from "src/oracles/types/ProviderRequest";

/** Did the app hear in time that an email came back? Not if it sent another one in the meantime. */
const cameBack = (past: PastWorld, life: Life, email: ProviderRequest) =>
  past.log.confirmed.some(({ event, request, status }) => {
    const time = past.events[event]?.time ?? 0;
    const start = life.tickets.find(({ channel }) => channel === "sms")?.due;

    return (
      request === email.number &&
      isBounce(status) &&
      life.seen.every((index) => index > event) &&
      (life.ended === null || life.ended > event) &&
      time < (start ?? 0) + RULES[life.letter.notification].lifetime &&
      life.tickets.every(
        (ticket) =>
          ticket.channel !== "email" ||
          ticket.event <= email.event ||
          ticket.event > event,
      )
    );
  });

/** The SMS of a code is only for those whom no email reached. A complaint is about one that did. */
const listFollowerEnds = (past: PastWorld, life: Life) => {
  const emails = findRequests(past, life, "email");

  const hasArrived = emails.some(
    (email) =>
      (email.answer === "submitted" || isDoubt(email)) &&
      !cameBack(past, life, email),
  );

  return [
    ...(hasArrived ? ["skipped: not-needed"] : []),
    // As long as nobody knows what became of the email, the SMS waits, and a code is useless after ten minutes.
    ...(emails.some((email) => email.answer === "busy" || isDoubt(email))
      ? ["dropped: expired"]
      : []),
  ];
};

/** For every message and channel, how it may have ended. Nothing may be missing, and nothing may have ended without a reason of its own. */
export const listEnds = (past: PastWorld) =>
  past.lives.flatMap((life) =>
    CHANNELS[life.letter.notification].map((channel) => {
      const tickets = life.tickets.filter((one) => one.channel === channel);

      if (tickets.length === 0) {
        return { life, channel, may: ["nothing"] };
      }

      const last = findRequests(past, life, channel).at(-1);
      const { may, isEnd } = listAnswers(past, life, channel);

      const isWishedAgain = tickets.some(
        ({ type, event }) =>
          type === "by hand" && last !== undefined && event > last.event,
      );

      if (isEnd && !isWishedAgain) {
        return { life, channel, may };
      }

      return {
        life,
        channel,
        may: [
          ...may,
          ...listReasons(past, life, channel),
          ...(channel === "sms" ? listFollowerEnds(past, life) : []),
        ],
      };
    }),
  );
