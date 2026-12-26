import type { Json } from "src/types/internal/Json";
import type { Outgoing } from "src/types/Outgoing";

/** What a retry has to repeat exactly. */
export type Body = Pick<
  Outgoing,
  "notification" | "group" | "unsubscribe" | "page"
> & {
  /** One for each device of this person, and at least one. */
  addresses: Json[];
  content: Json;
};
