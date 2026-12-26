import { getNotification } from "src/engine/getNotification";
import { copyPerson } from "src/engine/planning/copyPerson";
import { foretell } from "src/engine/planning/foretell";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import type { Engine } from "src/types/internal/Engine";
import type { PlanRequest } from "src/types/internal/PlanRequest";
import type { Outcome } from "src/types/Outcome";
import type { Planned } from "src/types/Planned";

/** No provider was asked, so there is no id of one. */
const hideId = (outcome: Outcome<string>): Outcome<string> => {
  if (outcome.status === "submitted") {
    return { status: "submitted", id: null };
  }

  return outcome;
};

/** What a send would do. It reads the store and writes nothing into it. */
export const plan = async (
  { app, store, environment }: Engine,
  request: PlanRequest,
): Promise<Planned<string, string>> => {
  const database = new MemoryDatabase();

  await copyPerson({ app, store, environment }, request, database);

  const { status, channels } = await foretell(
    { app, database, history: store.history, environment },
    request,
  );

  if (status === "duplicate" || status === "limited") {
    return { status };
  }

  const all: Extract<
    Planned<string, string>,
    { channels: unknown }
  >["channels"] = {};

  for (const name of getNotification(app, request.name).channels.keys()) {
    const found = channels.get(name);

    if (found === undefined) {
      all[name] = null;
      continue;
    }

    const { at, outcome, held, thrown } = found;

    if (thrown !== null) {
      console.error(`pong: ${request.name} on ${name} threw`, thrown.error);
    }

    all[name] = { at, outcome: hideId(outcome), held };
  }

  return { status, channels: all };
};
