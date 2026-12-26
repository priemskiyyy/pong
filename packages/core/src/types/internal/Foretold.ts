import type { Taken } from "src/types/internal/Taken";
import type { Outcome } from "src/types/Outcome";
import type { Queued } from "src/types/Queued";

/** What a plan found out. */
export type Foretold = {
  status: Queued["status"];
  /** Those that were asked, in the order in which the notification lists them. */
  channels: Map<
    string,
    {
      at: Date;
      outcome: Outcome<string>;
      held: { by: string; since: Date } | null;
      /** What your own code threw, if that is how it ended. */
      thrown: { error: unknown } | null;
      /** What the provider would have got. */
      letters: Taken[];
    }
  >;
};
