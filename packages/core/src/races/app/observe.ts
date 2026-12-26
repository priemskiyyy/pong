import { listOutcomes } from "src/oracles/app/listOutcomes";
import { toHandle } from "src/races/app/toHandle";
import type { Town } from "src/races/app/Town";
import { IDS } from "src/races/IDS";
import { SERVERS } from "src/races/SERVERS";
import type { Job } from "src/races/types/Job";
import type { Snapshot } from "src/races/types/Snapshot";

/** After an error inside, a transaction can only be rolled back. */
const getState = (jobs: Job[], number: number | null) => {
  if (number === null) {
    return "none";
  }

  if (jobs.some((job) => job.transaction === number && job.state === "threw")) {
    return "broken";
  }

  return "open";
};

/** What the providers got, what the servers did, and what `explain()` says. */
export const observe = async (town: Town): Promise<Snapshot> => {
  const { jobs, provider, transaction, workers, quiet, isOver } = town;
  const outcomes: Snapshot["outcomes"] = [];

  for (const id of IDS) {
    const found = await toHandle({ world: quiet }, id).explain();

    outcomes.push(...listOutcomes(found).map((last) => ({ id, ...last })));
  }

  return structuredClone({
    isOver,
    transaction: getState(jobs.list(), transaction.getNumber()),
    committed: transaction.committed,
    jobs: jobs.list(),
    asleep: SERVERS.filter((name) => workers[name].nap.isAsleep),
    requests: provider.requests,
    outcomes,
  });
};
