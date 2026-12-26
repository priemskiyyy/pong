import type { SkippingClock } from "src/development/SkippingClock";
import type { Jump } from "src/development/types/Jump";
import { Bell } from "src/engine/working/Bell";
import { WorkerLoop } from "src/engine/working/WorkerLoop";
import type { Engine } from "src/types/internal/Engine";

const POLL = 200;
const MOMENT = 10;
const PAUSE = 2_000;

/** The worker of development. It does one thing after the other, so that the clock never jumps while something is on its way. */
export class RehearsalLoop {
  #engine;
  #clock;
  #bell = new Bell();
  #line: Promise<unknown> = Promise.resolve();
  #isStopped = false;
  #worker: WorkerLoop | null = null;

  constructor(engine: Engine, clock: SkippingClock) {
    this.#engine = engine;
    this.#clock = clock;
  }

  /** Until somebody stops it. */
  run = async () => {
    while (!this.#isStopped) {
      await this.#bell.sleep(await this.#enqueue(this.#catchUp));
    }

    await this.#line;
  };

  stop = () => {
    this.#isStopped = true;
    this.#worker?.stop();
    this.#bell.ring();
  };

  /** Everything on the way is sent at its own time. Answers when the clock is there. */
  skip = (jump: Jump) =>
    this.#enqueue(() => this.#moveTo(jump(this.#clock.now())));

  /** To the moment when something happens again, if there is one. */
  skipToNext = () =>
    this.#enqueue(async () => {
      const next = await this.#send();

      if (next !== null) {
        await this.#moveTo(next);
      }
    });

  #enqueue = <Value>(work: () => Promise<Value>): Promise<Value> => {
    const running = this.#line.then(work);

    this.#line = Promise.allSettled([running]);

    return running;
  };

  /** Sends what may leave now, and answers when something else may. A slow channel holds up nobody who wants to skip ahead. */
  #send = async () => {
    if (this.#isStopped) {
      return null;
    }

    this.#worker = new WorkerLoop(this.#engine);

    return this.#worker.runAvailable();
  };

  /** Says how long to rest. */
  #catchUp = async () => {
    try {
      const next = await this.#send();
      const wait = (next ?? Infinity) - this.#clock.now();

      return Math.min(Math.max(wait, MOMENT), POLL);
    } catch (error) {
      console.error("pong: the worker cannot reach its store", error);

      return PAUSE;
    }
  };

  /** What is due and still there is held by a transaction that somebody has open, so it goes to no moment twice. */
  #moveTo = async (end: number) => {
    let last: number | null = null;
    let next = await this.#send();

    while (next !== null && next <= end && next !== last) {
      this.#clock.moveTo(next);

      last = next;
      next = await this.#send();
    }

    this.#clock.moveTo(end);
    await this.#send();
  };
}
