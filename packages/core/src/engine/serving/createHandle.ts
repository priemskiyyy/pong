import { getNotification } from "src/engine/getNotification";
import { explain } from "src/engine/person/explain";
import { readWhich } from "src/engine/person/readWhich";
import { stopMessages } from "src/engine/person/stopMessages";
import { plan } from "src/engine/planning/plan";
import { send } from "src/engine/sending/send";
import { createSwitches } from "src/engine/serving/createSwitches";
import { toPersonKey } from "src/engine/values/toPersonKey";
import type { At } from "src/types/At";
import type { Engine } from "src/types/internal/Engine";
import type { Values } from "src/types/internal/Values";
import { PongError } from "src/utils/PongError";

/** `notify.chat.newMessage`, with everything that hangs on it. */
export const createHandle = (engine: Engine, name: string) => {
  const { app } = engine;
  const { who, kind, fields } = getNotification(app, name);

  const stop = async (by: "seen" | "cancelled", input: Values) => {
    const which = readWhich(app, name, input);

    const isEverything =
      which.person === null && Object.keys(which.data).length === 0;

    // `cancel({})` would drop everything that anybody waits for. Mostly it is a value that somebody forgot.
    if (isEverything && fields.size > 0) {
      throw new PongError({
        code: "INVALID_DATA",
        message: `Say which ${name} is meant, with to or with its data`,
      });
    }

    await stopMessages(engine, by, ({ messages }) => {
      if (by === "seen") {
        return messages.unfinished(which);
      }

      return messages.find(which);
    });
  };

  const notify = async (
    { to, ...input }: Values,
    options: { tx: unknown; at?: At; only?: string[] },
  ) => {
    const people: unknown[] = Array.isArray(to) ? to : [to];

    const answers = await send(engine, {
      ...options,
      name,
      people: people.map((person) => toPersonKey(who, person)),
      input,
    });

    if (Array.isArray(to)) {
      return answers;
    }

    return answers[0];
  };

  const handle = Object.assign(notify, {
    seen: (which: Values) => stop("seen", which),
    cancel: (which: Values) => stop("cancelled", which),
    explain: (which: Values) => explain(engine, name, which),
    plan: async (
      { to, ...input }: Values,
      options: { at?: At; only?: string[] } = {},
    ) =>
      plan(engine, { ...options, name, person: toPersonKey(who, to), input }),
  });

  if (kind === "urgent") {
    return handle;
  }

  return Object.assign(handle, createSwitches(engine, name));
};
