import type { Hint } from "src/types/Hint";

/** The short form of a channel has no other fields, so that its time is never written twice. */
export type Alone<Timing> = Timing extends object
  ? Timing & {
      [
        Name in "when" | "content" | "default"
      ]?: Hint<`Write when: { after, unless } next to ${Name}`>;
    }
  : Timing;
