/** Sleeps for a while, or until somebody rings. A ring while nobody sleeps is not lost. */
export class Bell {
  #hasRung = false;
  #wake: (() => void) | null = null;

  ring = () => {
    this.#hasRung = true;
    this.#wake?.();
  };

  sleep = async (duration: number) => {
    if (!this.#hasRung) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, duration);

        this.#wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
    }

    this.#hasRung = false;
    this.#wake = null;
  };
}
