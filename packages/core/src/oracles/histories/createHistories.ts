import { CONSTRUCTED_HISTORIES } from "src/oracles/histories/CONSTRUCTED_HISTORIES";
import { HISTORIES } from "src/oracles/histories/HISTORIES";
import { STATES } from "src/oracles/histories/STATES";

/** The same histories for every law, each with a seed of its own. */
export const createHistories = (seed: number) => ({
  arbitrary: HISTORIES,
  runs: 300,
  fixedSeeds: [seed],
  states: STATES,
  constructed: CONSTRUCTED_HISTORIES,
});
