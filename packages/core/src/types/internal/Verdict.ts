import type { EndedOutcome } from "src/types/internal/EndedOutcome";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** What happens to one message of a delivery. */
export type Verdict =
  | { status: "go" }
  | {
      status: "wait";
      until: number;
      waits: StoredDelivery["waits"];
      /** Our user's own code threw. */
      hasThrown: boolean;
      /** The plugin that wants it to wait. */
      by: string | null;
    }
  | { status: "end"; outcome: EndedOutcome }
  /** There is no such message: the app ended its transaction in the middle of the send. */
  | { status: "missing" };
