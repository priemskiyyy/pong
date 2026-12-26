import { assertUnreachable } from "src/engine/values/assertUnreachable";
import { CHANNELS } from "src/oracles/CHANNELS";
import type { HistoryEvent } from "src/oracles/types/HistoryEvent";
import type { HistoryStep } from "src/oracles/types/HistoryStep";
import type { Letter } from "src/oracles/types/Letter";

/** Long enough for everything to expire. */
const FOREVER = 20 * 24 * 60;

const pickNewest = <Value>(found: Value[], pick: number) =>
  found[found.length - 1 - (pick % Math.max(found.length, 1))];

const pickChannel = ({ notification }: Letter, pick: number) => {
  const channels = CHANNELS[notification];

  return channels[pick % channels.length] ?? "push";
};

const isSame = (one: Letter, other: Letter) =>
  one.notification === other.notification &&
  one.person === other.person &&
  one.id === other.id;

/** Whatever is generated or shrunk becomes something that can happen in this order: only what was sent can be seen, and only a message that somebody wrote can be deleted. A step with nothing to act on is left out. */
export const resolveHistory = (steps: HistoryStep[]): HistoryEvent[] => {
  const events: HistoryEvent[] = [];
  let time = 0;
  let isRenamed = false;

  const listSent = () =>
    events.flatMap((event) => {
      if (event.type !== "sent") {
        return [];
      }

      return [event];
    });

  const resolve = (step: HistoryStep): HistoryEvent[] => {
    if (
      step.type === "chat" ||
      step.type === "code" ||
      step.type === "digest"
    ) {
      const { type, person, id } = step;
      const letter = { notification: type, person, id };

      return [
        { type: "sent", time, letter, title: "", planned: null, only: null },
      ];
    }

    if (step.type === "reminder") {
      const { type, person, id, title, wait } = step;
      const letter = { notification: type, person, id };

      return [
        {
          type: "sent",
          time,
          letter,
          title,
          planned: time + wait,
          only: null,
        },
      ];
    }

    if (step.type === "prefer") {
      const { type, person, notification, isWanted } = step;
      const letter: Letter = { notification, person, id: "" };
      const channel = pickChannel(letter, step.channel);

      return [{ type, time, person, notification, channel, isWanted }];
    }

    if (step.type === "renamed") {
      if (isRenamed) {
        return [];
      }

      isRenamed = true;

      return [{ type: "renamed", time }];
    }

    if (step.type === "deleted") {
      const written = listSent().filter(
        ({ letter }) => letter.notification === "chat",
      );

      const found = pickNewest(written, step.pick);

      if (found === undefined) {
        return [];
      }

      return [{ type: "deleted", time, id: found.letter.id }];
    }

    if (
      step.type === "switch" ||
      step.type === "address" ||
      step.type === "member" ||
      step.type === "broken" ||
      step.type === "trouble" ||
      step.type === "pass"
    ) {
      return [{ ...step, time }];
    }

    const sent = listSent();
    const found = pickNewest(sent, step.pick);

    if (found === undefined) {
      return [];
    }

    const { letter } = found;

    if (step.type === "seen" || step.type === "cancelled") {
      return [{ type: step.type, time, letter }];
    }

    const channel = pickChannel(letter, step.channel);

    if (step.type === "confirmed") {
      const { type, status, isOld } = step;

      return [{ type, time, letter, channel, status, isOld }];
    }

    if (step.type === "by hand") {
      const title =
        sent.filter((one) => isSame(one.letter, letter)).at(-1)?.title ?? "";

      return [
        { type: "sent", time, letter, title, planned: null, only: channel },
      ];
    }

    return assertUnreachable(step);
  };

  for (const step of steps) {
    events.push(...resolve(step));

    if (step.type === "pass") {
      time += step.minutes;
    }
  }

  return [...events, { type: "pass", time, minutes: FOREVER }];
};
