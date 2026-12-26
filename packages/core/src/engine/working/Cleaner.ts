import { readMemory } from "src/engine/readMemory";
import { HOUR } from "src/engine/time/HOUR";
import type { Engine } from "src/types/internal/Engine";

const MAX = 500;

/** Cleans up what is long over, a small portion at a time, so that it never holds up what is due. */
export class Cleaner {
  #store;
  #environment;
  #next = 0;

  constructor({ store, environment }: Pick<Engine, "store" | "environment">) {
    this.#store = store;
    this.#environment = environment;
  }

  /** Says if there may be more. If nothing is left, it looks again after an hour. */
  clean = async () => {
    const now = this.#environment.now();

    if (this.#store.history === null || now < this.#next) {
      return false;
    }

    const cleaned = await this.#cleanPortion(now);

    if (Math.max(...Object.values(cleaned)) === MAX) {
      return true;
    }

    this.#next = now + HOUR;

    return false;
  };

  /** Nobody waits for this, so an error never stops a worker. */
  #cleanPortion = async (now: number) => {
    const { messages, keys } = readMemory(this.#store);

    try {
      return await this.#store.transaction((transaction) =>
        transaction.cleanUp({
          now,
          messages: now - messages,
          keys: now - keys,
          max: MAX,
        }),
      );
    } catch (error) {
      console.error("pong: what is over was not cleaned up", error);

      return { messages: 0, keys: 0, paces: 0, batches: 0 };
    }
  };
}
