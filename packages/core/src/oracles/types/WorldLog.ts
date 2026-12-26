import type { Confirmed } from "src/oracles/types/Confirmed";
import type { LastOutcome } from "src/oracles/types/LastOutcome";
import type { ProviderRequest } from "src/oracles/types/ProviderRequest";
import type { SendAnswer } from "src/oracles/types/SendAnswer";

/** Everything that somebody outside of Pong can see of one history. */
export type WorldLog = {
  requests: ProviderRequest[];
  confirmed: Confirmed[];
  answers: SendAnswer[];
  outcomes: LastOutcome[];
};
