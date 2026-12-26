import type { HeldClock } from "src/engine/time/HeldClock";
import { createServed } from "src/races/app/createServed";
import type { Provider } from "src/races/app/Provider";
import { BOB } from "src/races/BOB";
import type { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";

type Shared = {
  clock: HeldClock;
  ids: { create: () => string };
  provider: Provider;
  isRelevant: (id: string) => boolean;
};

/** One process of the app: the real engine, on a clock and providers that it shares with the others. */
export const startServer = (
  { clock, ids, provider, isRelevant }: Shared,
  database: MemoryDatabase,
  name: string,
) =>
  startWorld(
    createServed(
      {
        send: {
          push: provider.createSend(name, "push"),
          email: provider.createSend(name, "email"),
          sms: provider.createSend(name, "sms"),
        },
        sendBatch: provider.createSendBatch(name, "email"),
      },
      isRelevant,
    ),
    {
      clock,
      ids,
      database,
      isLive: true,
      // Only tear decides what happens, and never the real clock.
      boarding: 2 ** 31 - 1,
      people: { user: [BOB] },
    },
  );
