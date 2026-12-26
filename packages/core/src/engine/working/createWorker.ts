import { findProblem } from "src/engine/working/findProblem";
import { runOnce } from "src/engine/working/runOnce";
import { toStoreError } from "src/engine/working/toStoreError";
import { WorkerLoop } from "src/engine/working/WorkerLoop";
import type { Engine } from "src/types/internal/Engine";
import type { Worker } from "src/types/Worker";

/** Stays, until somebody stops it. */
const stay = async (engine: Engine): ReturnType<Worker["start"]> => {
  const loop = new WorkerLoop(engine);
  const running = loop.runForever();

  return {
    status: "running",
    stop: async () => {
      loop.stop();
      await running;
    },
  };
};

export const createWorker = (engine: Engine, begin = stay): Worker => ({
  run: () => runOnce(engine, { signal: new AbortController().signal }),
  start: async () => {
    const error = await findProblem(engine);

    if (error !== null) {
      return { status: "failed", error };
    }

    try {
      return await begin(engine);
    } catch (cause) {
      return { status: "failed", error: toStoreError(cause) };
    }
  },
});
