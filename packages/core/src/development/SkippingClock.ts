/** The real clock, or ahead of it once somebody skipped. It never goes back. */
export class SkippingClock {
  #ahead = 0;

  now = () => Date.now() + this.#ahead;

  moveTo = (time: number) => {
    this.#ahead = Math.max(this.#ahead, time - Date.now());
  };
}
