import type { NotificationName } from "src/oracles/types/NotificationName";
import type { PersonName } from "src/oracles/types/PersonName";

/** What "the same message" means here: the same notification, person and id. In a chat, the first letter of the id is the room. */
export type Letter = {
  notification: NotificationName;
  person: PersonName;
  id: string;
};
