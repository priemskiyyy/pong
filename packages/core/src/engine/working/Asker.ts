import { askNext } from "src/engine/asking/askNext";
import { MINUTE } from "src/engine/time/MINUTE";
import type { Engine } from "src/types/internal/Engine";
import type { Next } from "src/types/internal/Next";

type End = {
  /** Nobody was asked if somebody else has it locked. Then a worker rests, or it would look all the time. */
  hasAsked: boolean;
  /** Set if the store failed. */
  failure: { error: unknown } | null;
};

/** Asks the providers that know only later what became of a message. One request at a time for each channel, and never in the way of what is sent. */
export class Asker {
  #engine;
  #handleEnd;
  #running = new Map<string, Promise<void>>();
  #rests = new Map<string, number>();

  constructor(engine: Engine, handleEnd: (end: End) => void) {
    this.#engine = engine;
    this.#handleEnd = handleEnd;
  }

  ask = ({ asks }: Next) => {
    const now = this.#engine.environment.now();

    for (const { channel, due } of asks) {
      const from = Math.max(due, this.#rests.get(channel) ?? 0);

      if (from <= now && !this.#running.has(channel)) {
        this.#running.set(channel, this.#run(channel));
      }
    }
  };

  isIdle = () => this.#running.size === 0;

  finish = async () => {
    await Promise.all(this.#running.values());
  };

  #run = async (channel: string) => {
    const end = await this.#askOnce(channel);

    this.#running.delete(channel);
    this.#handleEnd(end);
  };

  #askOnce = async (channel: string): Promise<End> => {
    try {
      return { hasAsked: await askNext(this.#engine, channel), failure: null };
    } catch (error) {
      console.error("pong: a receipt was not written down", error);
      this.#rests.set(channel, this.#engine.environment.now() + MINUTE);

      return { hasAsked: false, failure: { error } };
    }
  };
}
