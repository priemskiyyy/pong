import { findMorning } from "src/oracles/models/findMorning";
import { findRequests } from "src/oracles/models/findRequests";
import { findTickets } from "src/oracles/models/findTickets";
import { RULES } from "src/oracles/models/RULES";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { PastWorld } from "src/oracles/types/PastWorld";

const FOLLOWED: ChannelName[] = ["push", "email"];

/** The email channel sends ten a minute, so whoever is last in a line of forty waits four minutes. */
const LINE: { [Name in ChannelName]: number } = { push: 0, email: 4, sms: 0 };

/** For the first request about every message: how late it may be, and whom it may not have waited for. */
export const listTimes = (past: PastWorld) =>
  past.lives.flatMap((life) =>
    FOLLOWED.flatMap((channel) => {
      const [request] = findRequests(past, life, channel);

      if (request === undefined) {
        return [];
      }

      const { number, event, to, notification } = request;
      const tickets = findTickets(life, channel, event);
      const last = tickets.at(-1);

      const wasHeld =
        past.log.requests.some(
          (one) =>
            one.number < number &&
            one.channel === channel &&
            one.to === to &&
            one.answer === "busy",
        ) ||
        past.events
          .slice(0, event)
          .some((one) => one.type === "broken" && one.isBroken);

      // After a "busy", or an error in the app, a message waits for the next try.
      if (
        last === undefined ||
        tickets.some(({ type }) => type === "by hand") ||
        wasHeld
      ) {
        return [];
      }

      const { kind, window } = RULES[notification];
      const isLoud = channel === "push" && kind !== "urgent";
      const ready = last.due + window;

      const ahead = past.log.requests.filter(
        (one) =>
          one.channel === channel &&
          one.number < number &&
          one.event > last.event &&
          RULES[one.notification].kind !== "urgent",
      );

      return [
        {
          request,
          latest: (isLoud ? findMorning(to, ready) : ready) + LINE[channel],
          /** Everything less urgent that went first, although this one was already there. */
          ahead: kind === "urgent" ? ahead.map((one) => one.number) : [],
        },
      ];
    }),
  );
