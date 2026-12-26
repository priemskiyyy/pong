import type { HeldClock } from "src/engine/time/HeldClock";
import { createApp } from "src/oracles/app/createApp";
import { createNotifications } from "src/oracles/app/createNotifications";
import type { AppState } from "src/oracles/types/AppState";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";

/** The app before and after a deploy that gave every notification another name. The database outlives it. */
export const startApp = (
  options: Parameters<typeof createApp>[0],
  { state, clock }: { state: AppState; clock: HeldClock },
) => {
  const { people } = options;
  const pong = createApp(options);
  const notifications = createNotifications(pong, state);

  const world = {
    clock,
    people: { user: [people.bob, people.ann] },
    database: new MemoryDatabase(),
    isLive: true,
  };

  const before = startWorld(pong.serve({ app: notifications }), world);

  const after = startWorld(
    pong.serve(
      { moved: notifications },
      {
        renamed: {
          "app.chat": "moved.chat",
          "app.code": "moved.code",
          "app.digest": "moved.digest",
          "app.reminder": "moved.reminder",
        },
      },
    ),
    world,
  );

  return {
    before: { ...before, notify: before.notify.app },
    after: { ...after, notify: after.notify.moved },
  };
};
