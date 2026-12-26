import { MINUTE } from "src/engine/time/MINUTE";
import type { Hold } from "src/types/internal/Hold";

const isRightAfter = (moment: Date, before: Date) => {
  const late = moment.getTime() - before.getTime();

  return late >= 0 && late < MINUTE;
};

/** Who holds back what. The store only knows until when something waits. The oldest is forgotten first. */
export class Holds {
  #last = new Map<string, Hold>();
  #max;

  constructor(max: number) {
    this.#max = max;
  }

  /** Whoever says "a quarter of an hour" again and again has held it back all the time. */
  add = (hold: Hold) => {
    const { delivery, by, since } = hold;
    const before = this.#last.get(delivery);

    const isSame =
      before !== undefined &&
      before.by === by &&
      isRightAfter(since, before.until);

    this.#last.delete(delivery);
    this.#last.set(delivery, isSame ? { ...hold, since: before.since } : hold);

    const [oldest] = this.#last.keys();

    if (this.#last.size > this.#max && oldest !== undefined) {
      this.#last.delete(oldest);
    }
  };

  /** Who made this one wait until then, or until right before it. */
  find = (delivery: string, moment: Date) => {
    const hold = this.#last.get(delivery);

    if (hold === undefined || !isRightAfter(moment, hold.until)) {
      return null;
    }

    return { by: hold.by, since: hold.since };
  };
}
