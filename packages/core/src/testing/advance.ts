import type { HeldClock } from "src/engine/time/HeldClock";
import { drain } from "src/engine/working/drain";
import { findNext } from "src/engine/working/findNext";
import { getNextTime } from "src/engine/working/getNextTime";
import type { Engine } from "src/types/internal/Engine";

/** Goes from one moment where something happens to the next, until that much time is over. */
export const advance = async (
  engine: Engine,
  clock: HeldClock,
  duration: number,
) => {
  const end = clock.now() + duration;

  for (;;) {
    await drain(engine);

    const next = getNextTime(await findNext(engine));

    // What is due and still there is held by a transaction that the test has open.
    if (next === null || next > end || next <= clock.now()) {
      break;
    }

    clock.moveTo(next);
  }

  clock.moveTo(end);
};
