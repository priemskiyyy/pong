import { EVERYTHING } from "src/engine/people/EVERYTHING";
import { findSeen } from "src/engine/person/findSeen";
import { forget } from "src/engine/person/forget";
import { prefer } from "src/engine/person/prefer";
import { readChoices } from "src/engine/person/readChoices";
import { readInbox } from "src/engine/person/readInbox";
import { readSettings } from "src/engine/person/readSettings";
import { readWho } from "src/engine/person/readWho";
import { stopMessages } from "src/engine/person/stopMessages";
import type { Engine } from "src/types/internal/Engine";
import type { Values } from "src/types/internal/Values";

/** `served.person({ user: bob })` */
export const createPerson = (engine: Engine) => (someone: object) => {
  const { app, store } = engine;
  const { who, person } = readWho(someone);

  return {
    settings: async () =>
      readSettings(
        app,
        who,
        await store.transaction((transaction) =>
          transaction.preferences.read(person),
        ),
      ),
    inbox: (options: { before?: { id: string }; max?: number } = {}) =>
      readInbox(engine, person, options),
    seen: (which: "all" | { id: string }) =>
      stopMessages(engine, "seen", findSeen(person, { which })),
    prefer: async (channels: Values) =>
      prefer(
        engine,
        person,
        readChoices(EVERYTHING, channels, app.channels.keys()),
      ),
    forget: () => forget(engine, person),
  };
};
