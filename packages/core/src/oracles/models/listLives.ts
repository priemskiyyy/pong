import { CHANNELS } from "src/oracles/CHANNELS";
import { listLetters } from "src/oracles/listLetters";
import { isSameLetter } from "src/oracles/models/isSameLetter";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { HistoryEvent } from "src/oracles/types/HistoryEvent";
import type { Letter } from "src/oracles/types/Letter";
import type { Life } from "src/oracles/types/Life";
import type { Ticket } from "src/oracles/types/Ticket";

type Sent = Extract<HistoryEvent, { type: "sent" }>;

/** Only the email about a chat waits: it is for those who did not look within an hour. */
const getDelay = ({ notification }: Letter, channel: ChannelName) => {
  if (notification === "chat" && channel === "email") {
    return 60;
  }

  return 0;
};

const toTickets = (
  { time, letter, title, planned, only }: Sent,
  { event, isFirst }: { event: number; isFirst: boolean },
): Ticket[] => {
  if (only !== null) {
    return [{ type: "by hand", channel: only, event, due: time, title }];
  }

  if (!isFirst && planned === null) {
    return [];
  }

  return CHANNELS[letter.notification].map((channel) => ({
    type: isFirst ? "first" : "moved",
    channel,
    event,
    due: (planned ?? time) + getDelay(letter, channel),
    title,
  }));
};

const findEvents = (
  events: HistoryEvent[],
  type: "sent" | "seen" | "cancelled",
  letter: Letter,
) =>
  events.flatMap((event, index) => {
    if (event.type !== type || !isSameLetter(event.letter, letter)) {
      return [];
    }

    return [index];
  });

/** Every message of a history from its first moment to its last. */
export const listLives = (events: HistoryEvent[]): Life[] =>
  listLetters(events).flatMap((letter) => {
    const sent = findEvents(events, "sent", letter);
    const seen = findEvents(events, "seen", letter);
    const cancelled = findEvents(events, "cancelled", letter);

    // Whatever was sent with the same number of cancellations before it is the same message.
    const numbers = sent.map(
      (index) => cancelled.filter((one) => one < index).length,
    );

    return [...new Set(numbers)].map((before, place) => {
      const mine = sent.filter((_, one) => numbers[one] === before);
      const [began = 0] = mine;
      const ended = cancelled[before] ?? null;

      return {
        letter,
        number: place + 1,
        began,
        ended,
        seen: seen.filter(
          (one) => one > began && (ended === null || one < ended),
        ),
        tickets: mine.flatMap((index) => {
          const event = events[index];

          if (event?.type !== "sent") {
            return [];
          }

          return toTickets(event, { event: index, isFirst: index === began });
        }),
      };
    });
  });
