import { createRespond } from "src/engine/answering/createRespond";
import { createEngine } from "src/engine/createEngine";
import { createPerson } from "src/engine/person/createPerson";
import { unsubscribe } from "src/engine/person/unsubscribe";
import { StandIn } from "src/engine/planning/StandIn";
import { createNotify } from "src/engine/serving/createNotify";
import { createWebhooks } from "src/engine/serving/createWebhooks";
import type { HeldClock } from "src/engine/time/HeldClock";
import { toMilliseconds } from "src/engine/values/toMilliseconds";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import type { MemoryTransaction } from "src/store/MemoryTransaction";
import { advance } from "src/testing/advance";
import { findGiven } from "src/testing/findGiven";
import { runInDatabase } from "src/testing/runInDatabase";
import { Timeline } from "src/testing/Timeline";
import type { Duration } from "src/types/Duration";
import type { AnyServed } from "src/types/internal/AnyServed";
import type { PeopleOf } from "src/types/internal/PeopleOf";
import type { TestPong } from "src/types/TestPong";
import { PongError } from "src/utils/PongError";

type Options = {
  /** Everything in this world reads it. Two worlds with the same one are two servers. */
  clock: HeldClock;
  /** Two worlds with the same one are two versions of an app. */
  database?: MemoryDatabase;
  /** Without one, everything stays, however much time passes. */
  history?: Duration;
  /** Calls the real `send` of every channel, with the clock that the test holds. */
  isLive?: boolean;
  /** How long a provider may take, in milliseconds of the real clock. */
  patience?: number;
  /** How long a batch waits for somebody whose data takes its time, in milliseconds of the real clock. */
  boarding?: number;
  /** Random ones, if nobody needs the same ones every time. */
  ids?: { create: () => string };
};

/** The world behind `createTestPong()`, with what only the tests of Pong itself need. */
export function startWorld<App extends AnyServed>(
  served: App,
  options: Options & { people: PeopleOf<App> },
): TestPong<App>;

export function startWorld(
  served: AnyServed,
  options: Options & { people: { [who: string]: object[] | undefined } },
): object {
  const {
    clock,
    people,
    database = new MemoryDatabase(),
    patience = 30_000,
    boarding = 1_000,
    ids = { create: () => crypto.randomUUID() },
  } = options;

  const { implementation } = served["~pong"];
  const errors: PongError[] = [];

  /** Nobody of this kind would look like somebody who has left, and the test would never know why. */
  const refuseForgotten = (who: string) => async () => {
    const error = new PongError({
      code: "INVALID_CONFIGURATION",
      message: `This test has no people of the kind "${who}". Give them to createTestPong(), or an empty list`,
    });

    errors.push(error);
    throw error;
  };

  const standIns = [...implementation.channels].map(([name, channel]) => {
    const outbox: object[] = [];

    return {
      name,
      channel,
      outbox,
      standIn: new StandIn(channel, clock.now, ({ id, at, address, written }) =>
        outbox.push({ id, at, address, content: written }),
      ),
    };
  });

  const engine = createEngine({
    app: {
      ...implementation,
      channels: new Map(
        standIns.map(({ name, channel, standIn }) => [
          name,
          options.isLive === true ? channel : standIn.getTestChannel(),
        ]),
      ),
      people: new Map(
        [...implementation.people.keys()].map((who) => {
          const given = people[who];

          return [
            who,
            given === undefined ? refuseForgotten(who) : findGiven(who, given),
          ];
        }),
      ),
    },
    store: {
      type: "store",
      transaction: database.transaction,
      join: database.join,
      history: options.history ?? null,
    },
    environment: {
      now: clock.now,
      ids,
      patience,
      boarding,
    },
  });

  const timeline = new Timeline(engine);

  return {
    notify: createNotify(engine),
    transaction: async (run: (tx: MemoryTransaction) => Promise<void>) => {
      try {
        await runInDatabase(database, run);
      } catch (error) {
        timeline.addRollback();

        throw error;
      }
    },
    advance: async (by: Duration) => {
      await advance(engine, clock, toMilliseconds(by));

      const [error] = errors.splice(0);

      if (error !== undefined) {
        throw error;
      }
    },
    outbox: Object.fromEntries(
      standIns.map(({ name, outbox }) => [name, outbox]),
    ),
    confirm: createWebhooks(implementation.channels.keys(), () => engine),
    unsubscribe: (token: string) => unsubscribe(engine, token),
    person: createPerson(engine),
    respond: createRespond(engine),
    timeline: timeline.write,
    next: Object.fromEntries(
      standIns.map(({ name, standIn }) => [name, standIn.next]),
    ),
  };
}
