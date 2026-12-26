import { findPlace } from "src/engine/sending/findPlace";
import { lockGroup } from "src/engine/sending/lockGroup";
import type { Route } from "src/types/internal/Route";
import type { Sending } from "src/types/internal/Sending";
import type { StoredEntry } from "src/types/StoredEntry";

/** Those that wait for another channel come after it. */
const sortRoutes = (routes: Route[]) => {
  const sorted = new Set<Route>();

  const add = (route: Route) => {
    const leader = routes.find(({ channel }) => channel === route.unless);

    if (leader !== undefined) {
      add(leader);
    }

    sorted.add(route);
  };

  routes.forEach(add);

  return sorted;
};

/** Writes one delivery for each of these channels, or joins one that waits already. */
export const spread = async (
  sending: Sending,
  message: { id: string; person: string; at: number; routes: Route[] },
) => {
  const { transaction, ids, now, notification, names, group } = sending;
  const { id, person, at, routes } = message;
  const channels = routes.map(({ channel }) => channel);
  const others = await lockGroup(sending, { person, channels });
  const entries: StoredEntry[] = [];
  const starts = new Map<string, number>();

  for (const { channel, unless, due: planned } of sortRoutes(routes)) {
    // The window of a group can hold back the channel that has to fail first, and until then this one is not due.
    const leader = unless === null ? undefined : starts.get(unless);

    const { due, joined } = findPlace(sending, others, {
      channel,
      unless,
      at,
      due: Math.max(planned, leader ?? planned),
    });

    starts.set(channel, due);

    const member = {
      id,
      expires: due + notification.expires,
      threw: 0,
      stopped: null,
    };

    const delivery = joined ?? {
      id: ids.create(),
      notification: { name: names[0], kind: notification.kind },
      channel,
      person,
      group,
      unless,
      start: at,
      due,
      waits: { for: "channel" },
      tries: 0,
      lifecycle: { state: "pending" },
      messages: [],
      copy: null,
    };

    // If nothing is left to wait for but the time, then nothing may wake it earlier.
    const isTimed = delivery.waits.for === "channel" && leader === undefined;

    await transaction.deliveries.write({
      ...delivery,
      waits: isTimed ? { for: "time" } : delivery.waits,
      messages: [...delivery.messages, member],
    });

    entries.push({
      message: id,
      channel,
      at: now,
      outcome: { status: "pending", until: delivery.due },
    });
  }

  await transaction.history.add(entries);
};
