import { isComplaint } from "src/oracles/models/isComplaint";
import { RULES } from "src/oracles/models/RULES";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { HistoryEvent } from "src/oracles/types/HistoryEvent";
import type { NotificationName } from "src/oracles/types/NotificationName";
import type { PastWorld } from "src/oracles/types/PastWorld";
import type { PersonName } from "src/oracles/types/PersonName";
import type { ProviderRequest } from "src/oracles/types/ProviderRequest";

type Which = {
  person: PersonName;
  notification: NotificationName;
  channel: ChannelName;
};

/** What was true right before an event. For each question, the last one who said something about it is right. */
export const askThen = ({ events, log }: PastWorld, until: number) => {
  const getLastWord = <Word>(
    read: (event: HistoryEvent, index: number) => Word[],
    otherwise: Word,
  ) => events.slice(0, until).flatMap(read).at(-1) ?? otherwise;

  const isAbout = (
    { person, notification, channel }: Which,
    request: ProviderRequest | undefined,
  ) =>
    request?.to === person &&
    request.notification === notification &&
    request.channel === channel;

  /** A complaint is a no, like a no of the person, whether the provider says it later or at once. The same one again says nothing new. */
  const hasComplained = (which: Which, index: number) =>
    log.confirmed.some(
      ({ event, request, status }) =>
        event === index &&
        isComplaint(status) &&
        isAbout(which, log.requests[request - 1]) &&
        log.confirmed.every(
          (other) =>
            other.request !== request ||
            !isComplaint(other.status) ||
            other.event >= event,
        ),
    ) ||
    log.requests.some(
      (request) =>
        request.event === index &&
        request.answer === "unwanted" &&
        isAbout(which, request),
    );

  return {
    getAddress: (person: PersonName, channel: ChannelName) =>
      getLastWord<{ address: string | null }>(
        (event) => {
          if (
            event.type !== "address" ||
            event.person !== person ||
            event.channel !== channel
          ) {
            return [];
          }

          return [{ address: event.address }];
        },
        { address: "old" },
      ).address,

    isMember: (person: PersonName, room: string) =>
      getLastWord((event) => {
        if (
          event.type !== "member" ||
          event.person !== person ||
          event.room !== room
        ) {
          return [];
        }

        return [event.isMember];
      }, true),

    isDeleted: (id: string) =>
      events
        .slice(0, until)
        .some((event) => event.type === "deleted" && event.id === id),

    isBroken: () =>
      getLastWord((event) => {
        if (event.type !== "broken") {
          return [];
        }

        return [event.isBroken];
      }, false),

    /** Did the provider say so in this event already, before that request? Two that leave in the same minute do not know of each other. */
    hasJustComplained: (which: Which, before: ProviderRequest) =>
      RULES[which.notification].kind !== "urgent" &&
      log.requests.some(
        (request) =>
          request.event === before.event &&
          request.time < before.time &&
          request.answer === "unwanted" &&
          isAbout(which, request),
      ),

    /** Both switches have to be on. News is off until somebody says yes, and a code cannot be switched off. */
    isWanted: (which: Which) => {
      const { person, notification, channel } = which;
      const { kind } = RULES[notification];

      const isOn = getLastWord((event) => {
        if (
          event.type !== "switch" ||
          event.person !== person ||
          event.channel !== channel
        ) {
          return [];
        }

        return [event.isOn];
      }, true);

      const isChosen = getLastWord((event, index) => {
        if (hasComplained(which, index)) {
          return [false];
        }

        if (
          event.type !== "prefer" ||
          event.person !== person ||
          event.notification !== notification ||
          event.channel !== channel
        ) {
          return [];
        }

        return [event.isWanted];
      }, kind !== "news");

      return kind === "urgent" || (isOn && isChosen);
    },
  };
};
