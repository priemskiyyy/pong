import type { StoredRequest } from "src/types/internal/StoredRequest";
import type { Told } from "src/types/internal/Told";
import type { Verdict } from "src/types/internal/Verdict";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** A delivery after everything was asked: a verdict for each message, and what leaves if one of them may go. */
export type Prepared = {
  /** What the clock and the other channels said. If that changes before the message leaves, everything is asked again. */
  timing: Map<string, Verdict>;
  verdicts: Map<string, Verdict>;
  ready: {
    request: StoredRequest;
    /** May it go together with others? */
    isBatched: boolean;
    copy: StoredDelivery["copy"];
    line: string | null;
    told: Told;
  } | null;
};
