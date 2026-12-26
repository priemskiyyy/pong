import { findNext } from "src/engine/working/findNext";
import { isProduction } from "src/engine/working/isProduction";
import { toStoreError } from "src/engine/working/toStoreError";
import type { Engine } from "src/types/internal/Engine";
import { PongError } from "src/utils/PongError";

/** What keeps a worker from starting, or `null`. */
export const findProblem = async (engine: Engine) => {
  if (engine.app.development !== null && isProduction()) {
    return new PongError({
      code: "INVALID_CONFIGURATION",
      message: "development() does not run in production",
    });
  }

  try {
    await findNext(engine);

    return null;
  } catch (error) {
    return toStoreError(error);
  }
};
