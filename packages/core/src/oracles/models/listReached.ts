import { isBounce } from "src/oracles/models/isBounce";
import { isComplaint } from "src/oracles/models/isComplaint";
import { findRequests } from "src/oracles/models/findRequests";
import { findStop } from "src/oracles/models/findStop";
import { findSameKey } from "src/oracles/models/findSameKey";
import { getRoom } from "src/oracles/models/getRoom";
import { isDoubt } from "src/oracles/models/isDoubt";
import { RULES } from "src/oracles/models/RULES";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { HistoryEvent } from "src/oracles/types/HistoryEvent";
import type { Life } from "src/oracles/types/Life";
import type { PastWorld } from "src/oracles/types/PastWorld";

const listStates = (past: PastWorld, life: Life, channel: ChannelName) => {
  const { events, log } = past;
  const { letter, number, began, tickets } = life;
  const { notification, person, id } = letter;
  const requests = findRequests(past, life, channel);
  const [first] = requests;
  const mine = tickets.filter((ticket) => ticket.channel === channel);
  const byHand = mine.filter(({ type }) => type === "by hand");
  const texts = findRequests(past, life, "sms");

  /** Did it happen after this message was sent, and before a provider was asked for the first time? */
  const isWhileWaiting = (isRight: (event: HistoryEvent) => boolean) =>
    mine[0]?.event === began &&
    events.some(
      (event, index) =>
        index > began &&
        index < (first?.event ?? events.length) &&
        event.time <= (mine[0]?.due ?? 0) + RULES[notification].window &&
        isRight(event),
    );

  const bounces = log.confirmed.filter(
    ({ request, status }) =>
      isBounce(status) && requests.some((one) => one.number === request),
  );

  const states = [
    {
      name: "the newest of a group is gone",
      isSo:
        notification === "chat" &&
        first === undefined &&
        isWhileWaiting(
          (event) => event.type === "deleted" && event.id === id,
        ) &&
        log.requests.some(
          (request) =>
            request.channel === channel &&
            request.to === person &&
            request.event > began &&
            request.ids.some((one) => one < id && getRoom(one) === getRoom(id)),
        ),
    },
    {
      name: "seen before the email",
      isSo:
        notification === "chat" &&
        channel === "email" &&
        isWhileWaiting(
          (event) => event.type === "seen" && event.letter.id === id,
        ),
    },
    {
      name: "the email bounced after the SMS was skipped",
      isSo:
        channel === "email" &&
        bounces.some(({ event }) => texts.some((sms) => sms.event > event)),
    },
    {
      name: "the email bounced after an SMS by hand",
      isSo:
        channel === "email" &&
        bounces.some(({ event }) => texts.some((sms) => sms.event < event)),
    },
    {
      name: "the first request bounced after a second one by hand",
      isSo: bounces.some(({ event, request }) =>
        requests.some((one) => one.number > request && one.event < event),
      ),
    },
    {
      name: "renamed while something waits",
      isSo:
        first !== undefined && isWhileWaiting(({ type }) => type === "renamed"),
    },
    {
      name: "moved while it waits",
      isSo: mine.some(
        ({ type, event }) =>
          type === "moved" && first !== undefined && event < first.event,
      ),
    },
    {
      name: "sent again after it was cancelled",
      isSo: number > 1 && first !== undefined,
    },
    {
      name: "switched off while it waits",
      isSo: isWhileWaiting(
        (event) =>
          event.type === "prefer" &&
          event.person === person &&
          event.notification === notification &&
          event.channel === channel &&
          !event.isWanted,
      ),
    },
    {
      name: "a yes to news",
      isSo: notification === "digest" && first !== undefined,
    },
    {
      name: "a complaint",
      isSo: log.confirmed.some(({ status }) => status === "complained"),
    },
    {
      name: "a complaint later, and no arrival",
      isSo: log.confirmed.some(({ status }) => status === "unwanted"),
    },
    {
      name: "the same complaint again",
      isSo: requests.some(
        ({ number }) =>
          log.confirmed.filter(
            ({ request, status }) => isComplaint(status) && request === number,
          ).length > 1,
      ),
    },
    {
      name: "a complaint at once",
      isSo: requests.some(({ answer }) => answer === "unwanted"),
    },
    {
      name: "a complaint after a bounce",
      isSo: log.confirmed.some(
        ({ status, event, request }) =>
          status === "complained" &&
          bounces.some(
            (bounce) => bounce.request === request && bounce.event < event,
          ),
      ),
    },
    {
      name: "moved to a new address while it waits",
      isSo:
        first !== undefined &&
        isWhileWaiting(
          (event) =>
            event.type === "address" &&
            event.person === person &&
            event.channel === channel &&
            first.address === `${person} ${event.address}`,
        ),
    },
    {
      name: "waited for the morning",
      isSo:
        channel === "push" &&
        first !== undefined &&
        byHand.every(({ event }) => event > first.event) &&
        first.time > (mine[0]?.due ?? 0) + 60,
    },
    {
      name: "tried again after a busy",
      isSo: requests.some(
        ({ answer }, index) =>
          answer === "busy" && requests[index + 1] !== undefined,
      ),
    },
    {
      name: "tried again after a doubt",
      isSo: requests.some((request) =>
        findSameKey(past, request).some(isDoubt),
      ),
    },
    {
      name: "nobody knows",
      isSo: channel !== "email" && requests.some(isDoubt),
    },
    {
      name: "useless before the provider took it",
      isSo: requests.some(
        ({ answer, expires }, index) =>
          answer === "busy" &&
          (requests[index + 1]?.time ?? expires) >= expires,
      ),
    },
    {
      name: "a code in the middle of a crowd",
      isSo:
        first !== undefined &&
        RULES[notification].kind === "urgent" &&
        log.requests.some(
          (one) =>
            one.channel === channel &&
            one.event === first.event &&
            one.number > first.number &&
            RULES[one.notification].kind !== "urgent",
        ),
    },
    {
      name: "seen while nobody knew whether it arrived",
      isSo: requests.some(
        (request) => findStop(requests, request, life) === "seen",
      ),
    },
  ];

  return states.flatMap(({ name, isSo }) => {
    if (!isSo) {
      return [];
    }

    return [name];
  });
};

/** Which of the interesting places a history came through. */
export const listReached = (past: PastWorld) => {
  const channels: ChannelName[] = ["push", "email", "sms"];

  return new Set([
    ...past.log.requests.flatMap(({ ids }) => {
      if (ids.length < 2) {
        return [];
      }

      return ["two in one message"];
    }),
    ...past.log.answers.flatMap(({ status }) => {
      if (status !== "duplicate") {
        return [];
      }

      return ["the same message again"];
    }),
    ...past.lives.flatMap((life) =>
      channels.flatMap((channel) => listStates(past, life, channel)),
    ),
  ]);
};
