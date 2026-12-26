import { answerPreview } from "src/development/preview/answerPreview";
import { listShots } from "src/development/preview/listShots";
import { openPage } from "src/development/server/openPage";
import { openVault } from "src/examples/openVault";
import { readShowcase } from "src/examples/readShowcase";
import type { ExamplesOf } from "src/types/ExamplesOf";
import type { AnyServed } from "src/types/internal/AnyServed";
import type { AudienceOf } from "src/types/internal/AudienceOf";
import type { GivenShowcase } from "src/types/internal/GivenShowcase";
import type { Preview } from "src/types/Preview";

/**
 * A page on your computer that shows every example on each channel and in each language, and when it would go. Nothing is sent, and of your code only `content` and the plugins run.
 *
 * @example
 * ```ts
 * export const preview = createPreview(served, { examples, people: { user: [bob, olena] } });
 *
 * await preview.start(); // http://localhost:4401
 * ```
 */
export function createPreview<App extends AnyServed>(
  served: App,
  options: {
    examples: ExamplesOf<App>;
    /** Give one for each language that you write in. */
    people: AudienceOf<App>;
  },
): Preview;

export function createPreview(
  served: AnyServed,
  given: GivenShowcase,
): Preview {
  const { implementation, history } = served["~pong"];
  const showcase = readShowcase(implementation, given);

  return {
    "~pong": { type: "preview", served, showcase },
    start: async ({ port = 4401 } = {}) => {
      const app = openVault(implementation);
      const shots = await listShots(app, showcase);

      return openPage({
        port,
        answer: (request) =>
          answerPreview({ app, history, showcase, shots }, request),
        advice: `Is another preview running? Stop it, or write preview.start({ port: ${port + 1} })`,
        accompany: () => {
          console.info(
            `pong: http://localhost:${port} shows every notification`,
          );

          return async () => {};
        },
      });
    },
  };
}
