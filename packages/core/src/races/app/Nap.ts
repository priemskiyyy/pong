/** One connection hangs, or the whole server is frozen. */
type Sleeper = "connection" | "server";

/** Lets a server fall asleep before one of its next statements, with everything that it has locked. */
export class Nap {
  #left: number | null = null;
  #sleeper: Sleeper = "connection";
  #sleeping: Promise<void> | null = null;
  #wakeUp: (() => void) | null = null;

  isAsleep = false;

  /** Falls asleep before this statement, counted from now. */
  plan = (statements: number | null, sleeper: Sleeper = "connection") => {
    this.#left = statements;
    this.#sleeper = sleeper;
  };

  /** One more statement. */
  pass = async () => {
    if (this.#sleeping !== null && this.#sleeper === "server") {
      await this.#sleeping;
    }

    if (this.#left === null) {
      return;
    }

    this.#left -= 1;

    if (this.#left > 0) {
      return;
    }

    this.#left = null;
    this.isAsleep = true;

    this.#sleeping = new Promise<void>((resolve) => {
      this.#wakeUp = resolve;
    });

    await this.#sleeping;
  };

  end = () => {
    this.#left = null;
    this.isAsleep = false;
    this.#sleeping = null;
    this.#wakeUp?.();
    this.#wakeUp = null;
  };
}
