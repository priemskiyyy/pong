import { answerRehearsal } from "src/development/answerRehearsal";
import { RehearsalLoop } from "src/development/RehearsalLoop";
import { openPage } from "src/development/server/openPage";
import type { SkippingClock } from "src/development/SkippingClock";
import type { Stage } from "src/development/types/Stage";
import type { Engine } from "src/types/internal/Engine";
import type { Worker } from "src/types/Worker";

type Options = Pick<Stage, "notebook" | "standIns"> & {
  port: number;
  clock: SkippingClock;
};

/** The worker, and the page that shows what it does. One of them alone would only confuse. */
export const startPage = (
  engine: Engine,
  { port, clock, ...options }: Options,
): ReturnType<Worker["start"]> => {
  const loop = new RehearsalLoop(engine, clock);
  const stage = { engine, loop, ...options };

  return openPage({
    port,
    answer: (request) => answerRehearsal(stage, request),
    advice: `Is another worker running? Stop it, or write development({ port: ${port + 1} })`,
    accompany: () => {
      const running = loop.run();

      console.info(`pong: http://localhost:${port} shows what would be sent`);

      return async () => {
        loop.stop();
        await running;
      };
    },
  });
};
