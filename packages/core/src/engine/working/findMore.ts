import type { Engine } from "src/types/internal/Engine";

/** Nothing is due any more. Is there still something to do? A plugin that watched may have sent something, and what is over is cleaned up in portions. */
export const findMore = async ({ reporter, cleaner }: Engine) =>
  (await reporter.finish()) || (await cleaner.clean());
