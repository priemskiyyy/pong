import { askAhead } from "src/engine/planning/askAhead";
import { Breather } from "src/engine/planning/Breather";
import { dropSteps } from "src/engine/planning/dropSteps";
import { openWorld } from "src/engine/planning/openWorld";
import { send } from "src/engine/sending/send";
import { toOutcome } from "src/engine/toOutcome";
import { drain } from "src/engine/working/drain";
import { findNext } from "src/engine/working/findNext";
import { getNextTime } from "src/engine/working/getNextTime";
import type { Engine } from "src/types/internal/Engine";
import type { Foretold } from "src/types/internal/Foretold";
import type { PlanRequest } from "src/types/internal/PlanRequest";
import type { World } from "src/types/internal/World";

const readDeliveries = ({ store }: Engine, id: string) =>
  store.transaction((transaction) => transaction.deliveries.withMessages([id]));

/** Is every channel through with this message? */
const isOver = async (engine: Engine, id: string) => {
  const deliveries = await readDeliveries(engine, id);

  return deliveries.every(({ lifecycle }) => lifecycle.state === "done");
};

/** Sends it with the real engine, in a world of its own, and lets the time pass until every channel is through with it. */
export const foretell = async (
  world: World,
  { person, ...request }: PlanRequest,
): Promise<Foretold> => {
  const { engine, clock, taken, thrown, holds, failures } = openWorld(
    world,
    request.name,
  );

  const [answer] = await send(engine, {
    ...request,
    people: [person],
    tx: "none",
  });

  if (answer === undefined) {
    throw new Error("A send to one person has one answer");
  }

  if (answer.status === "duplicate" || answer.status === "limited") {
    return { status: answer.status, channels: new Map() };
  }

  const { status, id } = answer;

  await askAhead(engine, id, await readDeliveries(engine, id));

  const breather = new Breather();

  while (!(await isOver(engine, id))) {
    await drain(engine);
    await engine.reporter.finish();

    const [failure] = failures;

    if (failure !== undefined) {
      throw failure;
    }

    const next = getNextTime(await findNext(engine));

    if (next === null || next <= clock.now()) {
      break;
    }

    clock.moveTo(next);
    dropSteps(world.database);
    await breather.breathe();
  }

  const ways = new Map(
    (await readDeliveries(engine, id)).map((one) => [one.channel, one.id]),
  );

  const entries = await engine.store.transaction((transaction) =>
    transaction.history.read([id]),
  );

  const channels: Foretold["channels"] = new Map();

  for (const { channel, at, outcome } of entries) {
    const hasThrown = outcome.status === "failed" && outcome.reason === "threw";

    channels.set(channel, {
      at: new Date(at),
      outcome: toOutcome(outcome),
      held: holds.find(ways.get(channel) ?? "", new Date(at)),
      thrown: hasThrown ? (thrown.get(channel) ?? null) : null,
      letters: taken.flatMap((one) => {
        if (one.channel !== channel) {
          return [];
        }

        return [one.letter];
      }),
    });
  }

  return { status, channels };
};
