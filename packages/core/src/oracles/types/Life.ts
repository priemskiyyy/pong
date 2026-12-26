import type { Letter } from "src/oracles/types/Letter";
import type { Ticket } from "src/oracles/types/Ticket";

/** What is "the same message". It begins when the app sends it, and it ends when the app cancels it: after that, the same data is a new message. */
export type Life = {
  letter: Letter;
  /** 1, or more if it was cancelled and sent again. */
  number: number;
  /** The event that sent it, and the one that cancelled it. */
  began: number;
  ended: number | null;
  /** Every event in which the person saw it. */
  seen: number[];
  tickets: Ticket[];
};
