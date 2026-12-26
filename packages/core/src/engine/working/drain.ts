import { askNext } from "src/engine/asking/askNext";
import { findMore } from "src/engine/working/findMore";
import { startNext } from "src/engine/working/startNext";
import { tidy } from "src/engine/working/tidy";
import type { Engine } from "src/types/internal/Engine";
import type { Known } from "src/types/internal/Known";
import type { Kind } from "src/types/Kind";

const KINDS: Kind[] = ["urgent", "activity", "news"];

const deliverNext = async (engine: Engine, known: Known) => {
  const started = await startNext(engine, known, KINDS);

  if (started === null) {
    return false;
  }

  await started.delivering;

  return true;
};

/** One of each channel, and what its provider says about the ones before. */
const deliverRound = async (engine: Engine) => {
  let hasTaken = false;

  await tidy(engine);

  for (const known of engine.app.known) {
    if (await deliverNext(engine, known)) {
      hasTaken = true;
    }

    if (await askNext(engine, known.channel)) {
      hasTaken = true;
    }
  }

  return hasTaken;
};

/** Sends everything that is due, one after the other, and cleans up what is over. What becomes due by that is sent, too. */
export const drain = async (engine: Engine) => {
  let hasMore = true;

  while (hasMore) {
    hasMore = (await deliverRound(engine)) || (await findMore(engine));
  }
};
