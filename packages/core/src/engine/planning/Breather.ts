const LONGEST = 20;

/** Lets the rest of the process do something in between. Without it, long work that never waits for anything stops every other request. */
export class Breather {
  #last = Date.now();

  breathe = async () => {
    if (Date.now() - this.#last < LONGEST) {
      return;
    }

    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    this.#last = Date.now();
  };
}
