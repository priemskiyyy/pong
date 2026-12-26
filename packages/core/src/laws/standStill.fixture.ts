import { hashAtOnce } from "src/races/app/hashAtOnce";

// Without it, a send takes as long as another thread needs, and that is different on every machine.
hashAtOnce();

/** Until everybody is done, or waits for somebody. */
export const standStill = async () => {
  await new Promise((resolve) => setImmediate(resolve));
};
