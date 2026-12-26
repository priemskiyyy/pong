import { choice } from "@anomaly/tear/mbt";
import type { Choice } from "@anomaly/tear/mbt";
import { listPeople } from "src/races/choices/listPeople";
import { listProviders } from "src/races/choices/listProviders";
import { listTransaction } from "src/races/choices/listTransaction";
import { listWorkers } from "src/races/choices/listWorkers";
import type { Action } from "src/races/types/Action";
import type { ModelOptions } from "src/races/types/ModelOptions";
import type { Snapshot } from "src/races/types/Snapshot";

const REST: Choice<Action> = choice({ type: "rest" }, 10);

/** Everything that can happen next. At the end, everything comes to rest. */
export const listChoices = (
  snapshot: Snapshot,
  { sent, naps, isLast }: ModelOptions & { isLast: boolean },
): Choice<Action>[] => {
  if (snapshot.isOver) {
    return [];
  }

  if (isLast) {
    return [REST];
  }

  const weighed = [
    ...listPeople(sent),
    ...listTransaction(snapshot, sent.ids),
    ...listWorkers(snapshot, naps),
    ...listProviders(snapshot),
  ];

  return [REST, ...weighed.map(({ weight, action }) => choice(action, weight))];
};
