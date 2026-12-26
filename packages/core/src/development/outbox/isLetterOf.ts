import type { Letter } from "src/development/types/Letter";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** The key of a request starts with its delivery. More may follow: how often it was tried, and which address it is. */
export const isLetterOf = (
  letter: Pick<Letter, "id" | "channel">,
  { id, channel }: Pick<StoredDelivery, "id" | "channel">,
) =>
  letter.channel === channel &&
  (letter.id === `${channel}:${id}` ||
    letter.id.startsWith(`${channel}:${id}:`) ||
    letter.id.startsWith(`${channel}:${id}/`));
