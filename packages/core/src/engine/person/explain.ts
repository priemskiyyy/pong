import { getNotification } from "src/engine/getNotification";
import { readWhich } from "src/engine/person/readWhich";
import { toOutcome } from "src/engine/toOutcome";
import type { Explained } from "src/types/Explained";
import type { Engine } from "src/types/internal/Engine";
import type { Values } from "src/types/internal/Values";

/** Everything that happened to these messages, channel by channel. */
export const explain = async (
  { app, store }: Engine,
  name: string,
  input: Values,
): Promise<Explained<string, string>[]> => {
  const which = readWhich(app, name, input);

  const { messages, history } = await store.transaction(async (transaction) => {
    const messages = await transaction.messages.find(which);

    return {
      messages,
      history: await transaction.history.read(messages.map(({ id }) => id)),
    };
  });

  return messages.map(({ id, sent }) => {
    const channels: Explained<string, string>["channels"] = Object.fromEntries(
      [...getNotification(app, name).channels.keys()].map((channel) => [
        channel,
        [],
      ]),
    );

    for (const { message, channel, at, outcome } of history) {
      if (message === id) {
        channels[channel] = [
          ...(channels[channel] ?? []),
          { at: new Date(at), outcome: toOutcome(outcome) },
        ];
      }
    }

    return { id, sent: new Date(sent), channels };
  });
};
