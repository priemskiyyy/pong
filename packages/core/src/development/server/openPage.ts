import { listen } from "src/development/server/listen";
import type { PageAnswer } from "src/development/types/PageAnswer";
import type { PageRequest } from "src/development/types/PageRequest";
import type { Worker } from "src/types/Worker";
import { PongError } from "src/utils/PongError";

type Options = {
  port: number;
  answer: (request: PageRequest) => Promise<PageAnswer>;
  /** What to do about a port that somebody else has. */
  advice: string;
  /** What runs as long as the page is there, and how to end it. */
  accompany: () => () => Promise<void>;
};

/** Opens a page on this computer, or says why it cannot. */
export const openPage = async ({
  port,
  answer,
  advice,
  accompany,
}: Options): ReturnType<Worker["start"]> => {
  try {
    const page = await listen(port, answer);
    const stop = accompany();

    return {
      status: "running",
      stop: async () => {
        const stopped = stop();

        await page.close();
        await stopped;
      },
    };
  } catch (cause) {
    return {
      status: "failed",
      error: new PongError({
        code: "INVALID_CONFIGURATION",
        message: `Port ${port} cannot be used. ${advice}`,
        cause,
      }),
    };
  }
};
