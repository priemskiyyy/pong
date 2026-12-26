import { findProblem } from "src/engine/working/findProblem";
import { toStoreError } from "src/engine/working/toStoreError";
import { WorkerLoop } from "src/engine/working/WorkerLoop";
import type { Engine } from "src/types/internal/Engine";

/** Sends what is due now. If somebody ends it early, it finishes what is on its way and takes nothing new. */
export const runOnce = async (
  engine: Engine,
  { signal }: { signal: AbortSignal },
) => {
  const problem = await findProblem(engine);

  if (problem !== null) {
    throw problem;
  }

  const loop = new WorkerLoop(engine);

  signal.addEventListener("abort", loop.stop);

  if (signal.aborted) {
    loop.stop();
  }

  try {
    const next = await loop.runOnce();

    return { next: next === null ? null : new Date(next) };
  } catch (error) {
    throw toStoreError(error);
  } finally {
    signal.removeEventListener("abort", loop.stop);
  }
};
