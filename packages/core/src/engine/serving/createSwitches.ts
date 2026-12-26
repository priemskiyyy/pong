import { getNotification } from "src/engine/getNotification";
import { prefer } from "src/engine/person/prefer";
import { readChoices } from "src/engine/person/readChoices";
import { broadcast } from "src/engine/sending/broadcast";
import { toPersonKey } from "src/engine/values/toPersonKey";
import type { At } from "src/types/At";
import type { Engine } from "src/types/internal/Engine";
import type { Values } from "src/types/internal/Values";

/** What a notification has that somebody can switch off. */
export const createSwitches = (engine: Engine, name: string) => {
  const { who, channels } = getNotification(engine.app, name);

  return {
    prefer: async (preference: { to: unknown; channels: Values }) =>
      prefer(
        engine,
        toPersonKey(who, preference.to),
        readChoices(name, preference.channels, channels.keys()),
      ),
    broadcast: (
      input: Values,
      options: {
        audience: (after: unknown) => Promise<unknown[]>;
        max: number;
        at?: At;
      },
    ) => broadcast(engine, name, input, options),
  };
};
