import { askThen } from "src/oracles/models/askThen";
import { findLife } from "src/oracles/models/findLife";
import { findMorning } from "src/oracles/models/findMorning";
import { findSameKey } from "src/oracles/models/findSameKey";
import { findTickets } from "src/oracles/models/findTickets";
import { getRoom } from "src/oracles/models/getRoom";
import { hasFailed } from "src/oracles/models/hasFailed";
import { isDoubt } from "src/oracles/models/isDoubt";
import { RULES } from "src/oracles/models/RULES";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { Life } from "src/oracles/types/Life";
import type { PastWorld } from "src/oracles/types/PastWorld";
import type { ProviderRequest } from "src/oracles/types/ProviderRequest";
import type { Ticket } from "src/oracles/types/Ticket";

const getText = ({ notification, channel, ids }: ProviderRequest) => {
  if (notification === "code" && channel !== "push") {
    return `secret of ${ids[0]}`;
  }

  return null;
};

/** A message that was moved goes at its new time, and one that is sent by hand goes at once. */
const listDues = (tickets: Ticket[]) => {
  const planned = tickets.filter(({ type }) => type !== "by hand").at(-1);
  const byHand = tickets.filter(({ type }) => type === "by hand");

  return [...(planned === undefined ? [] : [planned]), ...byHand].map(
    ({ due }) => due,
  );
};

/** When a message of its group was to go that waited already when this one was sent. It goes together with that one, also if somebody saw that one in the meantime. */
const listJoined = (
  past: PastWorld,
  { letter }: Life,
  { tickets, channel }: { tickets: Ticket[]; channel: ChannelName },
) => {
  if (RULES[letter.notification].window === 0) {
    return [];
  }

  const group = past.lives.flatMap((life) => {
    if (
      life.letter.notification !== letter.notification ||
      life.letter.person !== letter.person ||
      getRoom(life.letter.id) !== getRoom(letter.id)
    ) {
      return [];
    }

    return life.tickets;
  });

  return tickets.flatMap(({ event }) => {
    const sent = past.events[event]?.time ?? 0;

    return group.flatMap((other) => {
      if (
        other.channel !== channel ||
        other.event >= event ||
        other.due < sent
      ) {
        return [];
      }

      return [other.due];
    });
  });
};

/** What every request had to look like, judged by the moment in which it left. A request that is tried again after a doubt is not judged a second time. */
export const listAllowed = (past: PastWorld) =>
  past.log.requests.flatMap((request) => {
    if (findSameKey(past, request).some(isDoubt)) {
      return [];
    }

    const { notification, channel, to, ids, time, event } = request;
    const { kind, lifetime, window } = RULES[notification];
    const then = askThen(past, event);
    const which = { person: to, notification, channel };
    const address = then.getAddress(to, channel);

    const messages = ids.map((id) => {
      const life = findLife(past, request, id);

      const tickets = life === null ? [] : findTickets(life, channel, event);

      return { id, life, tickets };
    });

    const pick = (isRight: (message: (typeof messages)[number]) => boolean) =>
      messages.flatMap((message) => {
        if (!isRight(message)) {
          return [];
        }

        return [message.id];
      });

    const dues = messages.flatMap(({ tickets }) => {
      const mine = listDues(tickets);

      if (mine.length === 0) {
        return [];
      }

      return [{ first: Math.min(...mine), last: Math.max(...mine) }];
    });

    return [
      {
        request,
        address: address === null ? null : `${to} ${address}`,
        seen: pick(
          ({ id }) =>
            notification !== "chat" ||
            (then.isMember(to, getRoom(id)) &&
              !then.isDeleted(id) &&
              !then.isBroken()),
        ),
        wanted: pick(
          () => then.isWanted(which) && !then.hasJustComplained(which, request),
        ),
        asked: pick(({ tickets }) => tickets.length > 0),
        due: pick(({ life, tickets }) =>
          [
            ...listDues(tickets),
            ...(life === null
              ? []
              : listJoined(past, life, { tickets, channel })),
          ].some((due) => due <= time),
        ),
        needed: pick(
          ({ life, tickets }) =>
            channel !== "sms" ||
            tickets.some(({ type }) => type === "by hand") ||
            (life !== null &&
              hasFailed(past, { life, channel: "email" }, request)),
        ),
        expires: {
          from: Math.max(...dues.map(({ first }) => first)) + lifetime,
          until: Math.max(...dues.map(({ last }) => last)) + window + lifetime,
        },
        time:
          kind === "urgent" || channel === "email"
            ? time
            : findMorning(to, time),
        title: messages.at(-1)?.tickets.at(-1)?.title ?? "",
        text: getText(request),
      },
    ];
  });
