import { assert, host, test } from "@anomaly/tear/mbt";
import { act } from "src/races/app/act";
import { hashAtOnce } from "src/races/app/hashAtOnce";
import { observe } from "src/races/app/observe";
import { Town } from "src/races/app/Town";
import { listChoices } from "src/races/choices/listChoices";
import { describeRequests } from "src/races/laws/describeRequests";
import { LAWS } from "src/races/laws/LAWS";
import type { Action } from "src/races/types/Action";
import type { ModelOptions } from "src/races/types/ModelOptions";
import type { Snapshot } from "src/races/types/Snapshot";

const STEPS = 30;

const town = host<Town, Action, null, Snapshot>({
  open: () => {
    hashAtOnce();

    return new Town();
  },
  scheduler: ({ scheduler }) => scheduler,
  act: async (town, action) => {
    town.jobs.startRound(town.provider.requests.length);
    await act(town, action);

    return null;
  },
  round: async (town, actions) => {
    town.jobs.startRound(town.provider.requests.length);

    const sorted = [...actions].sort(
      (one, other) =>
        Number(one.type === "rest") - Number(other.type === "rest"),
    );

    for (const action of sorted) {
      await act(town, action);
    }

    return actions.map(() => null);
  },
  observe,
  close: ({ provider }) => provider.rest(),
});

/** The same town for every model. Only what is sent there is different. */
export const createModel = (id: string, options: ModelOptions) =>
  test<Action, undefined, { town: typeof town }>({
    id,
    maxSteps: STEPS,
    concurrency: 3,
    hosts: { town },
    choices: ({ snapshots, step }) =>
      listChoices(snapshots.town, { ...options, isLast: step >= STEPS - 1 }),
    act: ({ hosts }, action) => {
      hosts.town.send(action);
    },
    check: ({ snapshots }) => {
      for (const [name, find] of LAWS) {
        const wrong = find(snapshots.town);

        assert(
          wrong.length === 0,
          name,
          `${wrong.join(". ")}. ${describeRequests(snapshots.town)}`,
        );
      }
    },
  });
