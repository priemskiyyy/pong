/** Stays closed until somebody opens it, so that a test can decide who comes first. */
export class Gate {
  #open: () => void = () => {};

  opened = new Promise<void>((resolve) => {
    this.#open = resolve;
  });

  open = () => this.#open();
}
