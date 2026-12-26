import type { Observation } from "@tanstack/oracles";
import { changeFirst } from "src/oracles/histories/changeFirst";
import { LastOutcome } from "src/oracles/types/LastOutcome";

/** A trace in which `explain()` says something else about one message. */
export const changeOutcomes = (
  trace: Iterable<Observation>,
  change: (outcome: LastOutcome) => LastOutcome[] | null,
) => changeFirst(trace, "outcome", LastOutcome, change);
