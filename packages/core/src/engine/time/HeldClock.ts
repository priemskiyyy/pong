/** Stands still until a test moves it, and never goes back. */
export class HeldClock {
  #now;

  constructor(now: Date) {
    this.#now = now.getTime();
  }

  now = () => this.#now;

  moveTo = (time: number) => {
    this.#now = Math.max(this.#now, time);
  };
}
