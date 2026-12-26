import { askThen } from "src/oracles/models/askThen";
import { getRoom } from "src/oracles/models/getRoom";
import { RULES } from "src/oracles/models/RULES";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { Life } from "src/oracles/types/Life";
import type { PastWorld } from "src/oracles/types/PastWorld";

/** What the world itself gives as a reason that a message never left: something that was so while time passed. Another message is never a reason. */
export const listReasons = (
  past: PastWorld,
  { letter, ended, seen, tickets }: Life,
  channel: ChannelName,
) => {
  const { person, notification, id } = letter;
  const began = tickets.find((ticket) => ticket.channel === channel)?.event;

  if (began === undefined) {
    return [];
  }

  const moments = past.events.flatMap(({ type }, index) => {
    if (type !== "pass" || index < began || (ended !== null && index > ended)) {
      return [];
    }

    // While time passes, a provider can say that they complained.
    return [askThen(past, index), askThen(past, index + 1)];
  });

  const isWanted = moments.every((then) =>
    then.isWanted({ person, notification, channel }),
  );

  const reasons: { isSo: boolean; outcome: string }[] = [
    { isSo: ended !== null, outcome: "dropped: cancelled" },
    { isSo: seen.some((index) => index > began), outcome: "dropped: seen" },
    {
      isSo: moments.some((then) => then.getAddress(person, channel) === null),
      outcome: "skipped: no-address",
    },
    {
      isSo: !isWanted,
      outcome:
        RULES[notification].kind === "news"
          ? "dropped: consent"
          : "dropped: preferences",
    },
    // The big switch, or a no after a yes, is the word of `preferences()`, also for news.
    { isSo: !isWanted, outcome: "dropped: preferences" },
    {
      isSo:
        notification === "chat" &&
        moments.some((then) => !then.isMember(person, getRoom(id))),
      outcome: "dropped: access",
    },
    {
      isSo:
        notification === "chat" && moments.some((then) => then.isDeleted(id)),
      outcome: "dropped: gone",
    },
    {
      isSo: notification === "chat" && moments.some((then) => then.isBroken()),
      outcome: "failed: threw",
    },
  ];

  return reasons.flatMap(({ isSo, outcome }) => {
    if (!isSo) {
      return [];
    }

    return [outcome];
  });
};
