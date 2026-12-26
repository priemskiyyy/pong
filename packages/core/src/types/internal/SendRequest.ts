import type { At } from "src/types/At";
import type { Values } from "src/types/internal/Values";

/** What `notify.chat.newMessage` was called with. */
export type SendRequest = {
  name: string;
  /** The keys of the people, in the order in which they were passed. */
  people: string[];
  input: Values;
  tx: unknown;
  at?: At | undefined;
  only?: string[] | undefined;
};
