import { Asker } from "src/engine/working/Asker";
import { Bell } from "src/engine/working/Bell";
import { findMore } from "src/engine/working/findMore";
import { findNext } from "src/engine/working/findNext";
import { getNextTime } from "src/engine/working/getNextTime";
import { startNext } from "src/engine/working/startNext";
import { tidy } from "src/engine/working/tidy";
import type { Engine } from "src/types/internal/Engine";
import type { Known } from "src/types/internal/Known";
import type { Next } from "src/types/internal/Next";
import type { Started } from "src/types/internal/Started";
import type { Kind } from "src/types/Kind";

type Lane = {
  known: Known;
  kinds: Kind[];
  places: number;
  running: Set<Promise<unknown>>;
  /** Only one batch at a time looks for more, or there would be many small ones. */
  isGathering: boolean;
};

type GetTime = (channel: Next["channels"][number]) => number;

const listLanes = (known: Known, isBatching: boolean): Lane[] => {
  const empty = { known, isGathering: false };

  return [
    { ...empty, kinds: ["urgent"], places: 4, running: new Set() },
    {
      ...empty,
      kinds: ["urgent", "activity", "news"],
      // Every batch has several hands.
      places: isBatching ? 4 : 16,
      running: new Set(),
    },
  ];
};

const POLL = 200;
const MOMENT = 10;
const LONGEST_REST = 30_000;

/** Sends what is due, several at the same time on each channel. What is urgent has places of its own, so that a slow provider full of newsletters never holds back a code. */
export class WorkerLoop {
  #engine;
  #lanes;
  #bell = new Bell();
  #asker;
  #isStopped = false;
  #failure: { error: unknown } | null = null;

  constructor(engine: Engine) {
    this.#engine = engine;
    this.#asker = new Asker(engine, ({ hasAsked, failure }) => {
      this.#failure = failure ?? this.#failure;

      if (hasAsked) {
        this.#bell.ring();
      }
    });
    this.#lanes = engine.app.known.flatMap((known) => {
      const { batch = null } = engine.app.channels.get(known.channel) ?? {};

      return listLanes(known, batch !== null);
    });
  }

  /** Until nothing is due any more, and what is over is cleaned up. Answers when something will be due. */
  runOnce = () => this.#runToEnd(({ due }) => due);

  /** The same, but what only waits for the speed of its channel is left for the next time. */
  runAvailable = () => this.#runToEnd(({ due, free }) => Math.max(due, free));

  #runToEnd = async (getTime: GetTime) => {
    try {
      return await this.#runUntilDone(getTime);
    } finally {
      // Whoever called it may stop this process right after it.
      await this.#finish();
    }
  };

  /** Until somebody stops it. A database that is away for a while does not end it. */
  runForever = async () => {
    let round = { failures: 0, rest: 0 };

    while (!this.#isStopped) {
      round = await this.#goRound(round.failures);
      await this.#bell.sleep(round.rest);
    }

    await this.#finish();
  };

  /** Takes nothing new, and whatever runs ends when the last request is through. */
  stop = () => {
    this.#isStopped = true;
    this.#bell.ring();
  };

  #runUntilDone = async (getTime: GetTime) => {
    await tidy(this.#engine);

    while (this.#failure === null) {
      if (this.#isStopped) {
        return null;
      }

      // What ends while it looks can wake something else, and it would not see that any more.
      const wasIdle = this.#isIdle();
      const found = await this.#tick();
      const { next } = found;
      const now = this.#engine.environment.now();

      const times = [
        ...next.channels.map(getTime),
        ...next.asks.map(({ due }) => due),
      ];

      const isDue = times.some((time) => time <= now);

      if (!isDue && wasIdle && (await findMore(this.#engine))) {
        continue;
      }

      if (!isDue && wasIdle) {
        return getNextTime(next);
      }

      await this.#bell.sleep(this.#getRest(found));
    }

    throw this.#failure.error;
  };

  /** Takes what is due, and says how long to rest. After every failure in a row that is longer. */
  #goRound = async (failures: number) => {
    try {
      await tidy(this.#engine);

      const found = await this.#tick();

      await this.#engine.cleaner.clean();

      return { failures: 0, rest: this.#getRest(found) };
    } catch (error) {
      console.error("pong: the worker cannot reach its store", error);

      return {
        failures: failures + 1,
        rest: Math.min(POLL * 2 ** (failures + 1), LONGEST_REST),
      };
    }
  };

  #tick = async () => {
    const next = await findNext(this.#engine);
    const now = this.#engine.environment.now();

    if (!this.#isStopped) {
      this.#asker.ask(next);
    }

    const open = new Set(
      next.channels.flatMap(({ channel, due, free }) => {
        if (due > now || free > now) {
          return [];
        }

        return [channel];
      }),
    );

    // All at the same time, so that no channel waits for another one. If the store fails for one, the others still end before anybody hears of it.
    const answers = await Promise.allSettled(
      this.#lanes.map(async (lane) => {
        if (!open.has(lane.known.channel)) {
          return false;
        }

        return this.#fill(lane);
      }),
    );

    const taken = answers.map((answer) => {
      if (answer.status === "rejected") {
        throw answer.reason;
      }

      return answer.value;
    });

    return { next, hasTaken: taken.includes(true) };
  };

  /** Says if there was anything to take. Only for the places that are free now: a provider that is as fast as this would keep it here forever. */
  #fill = async (lane: Lane) => {
    const { known, kinds, places } = lane;
    const free = places - lane.running.size;
    let hasTaken = false;

    for (let place = 0; place < free; place += 1) {
      if (this.#isStopped || lane.isGathering) {
        return hasTaken;
      }

      const started = await startNext(this.#engine, known, kinds);

      if (started === null) {
        return hasTaken;
      }

      hasTaken = true;

      const { gathering, delivering } = started;

      const running = Promise.all([delivering, this.#gather(lane, gathering)])
        .catch((error: unknown) => {
          console.error("pong: a delivery was not written down", error);
          this.#failure = { error };
        })
        .finally(() => {
          lane.running.delete(running);
          this.#bell.ring();
        });

      lane.running.add(running);
    }

    return hasTaken;
  };

  /** Nothing else is taken there until the batch has everybody. */
  #gather = async (lane: Lane, gathering: Started["gathering"]) => {
    if (gathering === null) {
      return;
    }

    lane.isGathering = true;

    try {
      await gathering;
    } finally {
      lane.isGathering = false;
      this.#bell.ring();
    }
  };

  /** Never longer than a poll. What is due and was not taken has no free place, and the bell rings when there is one. */
  #getRest = ({ next, hasTaken }: { next: Next; hasTaken: boolean }) => {
    if (hasTaken) {
      return MOMENT;
    }

    const wait =
      (getNextTime(next) ?? Infinity) - this.#engine.environment.now();

    if (wait <= 0) {
      return POLL;
    }

    return Math.min(Math.max(wait, MOMENT), POLL);
  };

  #isIdle = () =>
    this.#asker.isIdle() &&
    this.#lanes.every(({ running }) => running.size === 0);

  #finish = async () => {
    await Promise.all(this.#lanes.flatMap(({ running }) => [...running]));
    await this.#asker.finish();
    await this.#engine.reporter.finish();
  };
}
