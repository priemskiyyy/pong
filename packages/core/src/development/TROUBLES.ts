import type { Trouble } from "src/types/Trouble";

/** What the next message of a channel can run into, in the words of the page. */
export const TROUBLES = {
  refused: "is refused",
  "address-gone": "finds a dead address",
  unwanted: "hears that they wanted no more of it",
  busy: "finds the provider busy",
  timeout: "gets no answer",
  "crash-after-submit": "arrives, and the answer is lost",
} satisfies { [Name in Trouble]: string };
