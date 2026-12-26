import { confirm } from "src/engine/settling/confirm";
import type { Confirmation } from "src/types/Confirmation";
import type { Engine } from "src/types/internal/Engine";
import type { Webhooks } from "src/types/Webhooks";

/** `confirm.email` and the others, for what providers tell us later. */
export function createWebhooks<Channels>(
  channels: Iterable<string>,
  getEngine: () => Engine,
): Webhooks<Channels>;

export function createWebhooks(
  channels: Iterable<string>,
  getEngine: () => Engine,
): object {
  return Object.fromEntries(
    [...channels].map((channel) => [
      channel,
      async (message: { id: string }, confirmation: Confirmation) => {
        const engine = getEngine();
        const answer = await confirm(engine, channel, message, confirmation);

        // Some servers stop as soon as the provider has its answer.
        await engine.reporter.finish();

        return answer;
      },
    ]),
  );
}
