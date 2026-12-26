import type { Choice } from "src/development/preview/types/Choice";
import { createEnvironment } from "src/engine/createEnvironment";
import { foretell } from "src/engine/planning/foretell";
import { findNextTime } from "src/engine/time/findNextTime";
import { readClock } from "src/engine/time/readClock";
import { describeError } from "src/engine/values/describeError";
import { toPersonKey } from "src/engine/values/toPersonKey";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { FieldImplementation } from "src/types/internal/FieldImplementation";
import type { Foretold } from "src/types/internal/Foretold";
import type { World } from "src/types/internal/World";

type When = Pick<Foretold, "channels"> & {
  sent: Date;
  /** Why nobody knows, if one of the plugins threw or the example is broken. */
  problem: string | null;
};

/** The same app, but it finds what the example says and nothing else. Whoever is shown may see it, or there would be nothing to look at. */
const stage = (
  app: AppImplementation,
  { name, notification, person, occasion }: Choice,
): AppImplementation => {
  const { loaded = {} } = occasion.item.example;

  const fields = [...notification.fields].map(
    ([field, implementation]): [string, FieldImplementation] => {
      if (implementation.type !== "entity") {
        return [field, implementation];
      }

      return [field, { ...implementation, load: async () => [loaded[field]] }];
    },
  );

  return {
    ...app,
    only: null,
    people: new Map([[notification.who, async () => [person.item]]]),
    notifications: new Map([
      [
        name,
        {
          ...notification,
          fields: new Map(fields),
          access: "everyone",
          relevant: null,
        },
      ],
    ]),
  };
};

/** What each channel would do with it, if it were sent at this time. */
export const askWhen = async (
  { app, history }: Pick<World, "app" | "history">,
  choice: Choice,
): Promise<When> => {
  const { name, notification, person, occasion, clock, wants } = choice;
  const { zone } = person.item;
  const key = toPersonKey(notification.who, person.item);
  const database = new MemoryDatabase();
  const now = findNextTime({ now: Date.now(), time: readClock(clock), zone });
  const sent = new Date(now);

  // What is wrong with it stands beside its words already.
  if (occasion.item.status === "invalid") {
    return { sent, channels: new Map(), problem: null };
  }

  await database.transaction(async ({ preferences }) => {
    for (const [channel, wanted] of wants ?? []) {
      await preferences.write({ person: key, name, channel, wanted });
    }
  });

  try {
    const { channels } = await foretell(
      {
        app: stage(app, choice),
        database,
        history,
        environment: createEnvironment(() => now),
      },
      { name, person: key, input: occasion.item.example.data },
    );

    return { sent, channels, problem: null };
  } catch (error) {
    return { sent, channels: new Map(), problem: describeError(error) };
  }
};
