import type { ChannelName } from "src/oracles/types/ChannelName";
import type { Life } from "src/oracles/types/Life";

/** Why a message may go to a channel at that moment. After somebody saw or cancelled it, only a new wish by hand counts. */
export const findTickets = (
  { ended, seen, tickets }: Life,
  channel: ChannelName,
  until: number,
) => {
  if (ended !== null && ended < until) {
    return [];
  }

  const mine = tickets.filter(
    (ticket) => ticket.channel === channel && ticket.event < until,
  );

  const lastSeen = seen.filter((index) => index < until).at(-1);

  if (lastSeen === undefined) {
    return mine;
  }

  const wish = mine.find(
    ({ type, event }) => type === "by hand" && event > lastSeen,
  );

  return mine.filter(({ event }) => wish !== undefined && event >= wish.event);
};
