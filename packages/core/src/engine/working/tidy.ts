import { dropUnknown } from "src/engine/working/dropUnknown";
import { recover } from "src/engine/working/recover";
import type { Engine } from "src/types/internal/Engine";

/** What a dead worker or an old version left behind. */
export const tidy = async (engine: Engine) => {
  while (await recover(engine)) {
    // One transaction for each, so that none of them holds a lock for long.
  }

  while (await dropUnknown(engine)) {
    // The same.
  }
};
