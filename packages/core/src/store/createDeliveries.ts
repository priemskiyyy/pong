import { compareRows } from "src/engine/compareRows";
import { isUnsent } from "src/engine/isUnsent";
import { hasLeft } from "src/store/hasLeft";
import { listAsks } from "src/store/listAsks";
import { listInbox } from "src/store/listInbox";
import { listTaken } from "src/store/listTaken";
import type { Session } from "src/store/Session";
import type { Known } from "src/types/internal/Known";
import type { Kind } from "src/types/Kind";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

const RANKS = { urgent: 0, activity: 1, news: 2 } satisfies {
  [Name in Kind]: number;
};

const isKnown = ({ channel, notification }: StoredDelivery, known: Known) =>
  channel === known.channel && known.names.includes(notification.name);

const findMinimum = (times: number[]) => {
  if (times.length === 0) {
    return null;
  }

  return times.reduce((first, time) => Math.min(first, time));
};

export const createDeliveries = (
  session: Session,
): StoreTransaction["deliveries"] => {
  const { deliveries, messages, lock, tryLock, check } = session;

  const listWaiting = () => {
    check();

    return deliveries.list("state pending", "state doubtful");
  };

  /** Those that stand in a line, in the order of their places. */
  const listLine = (line: string) => {
    check();

    return deliveries
      .list(`line ${line}`)
      .flatMap((delivery) => {
        const { waits } = delivery;

        if (waits.for !== "line" || !isUnsent(delivery)) {
          return [];
        }

        return [{ id: delivery.id, place: waits.place }];
      })
      .sort((one, other) => one.place - other.place);
  };

  const listAlike = ({ notification, channel }: StoredDelivery) =>
    deliveries.list(`through ${channel} ${notification.name}`);

  /** Skips what somebody else has locked. */
  const takeFirst = (found: StoredDelivery[]) =>
    found.find(({ id }) => tryLock(`delivery ${id}`)) ?? null;

  return {
    write: async (delivery) => {
      await lock(`delivery ${delivery.id}`);
      deliveries.write(delivery.id, delivery);
    },
    remove: async (id) => {
      await lock(`delivery ${id}`);
      deliveries.remove(id);
    },
    lock: async (ids) => {
      for (const { id } of deliveries.pick(ids).sort(compareRows)) {
        await lock(`delivery ${id}`);
      }

      return deliveries.pick(ids);
    },
    tryLock: async (ids) =>
      deliveries.pick(ids.filter((id) => tryLock(`delivery ${id}`))),
    withMessages: async (ids) => {
      check();

      return deliveries.list(...ids.map((id) => `message ${id}`));
    },
    inGroup: async ({ names, person, channel, group, after }) => {
      check();

      return deliveries
        .list(`group ${group}`)
        .filter(
          (delivery) =>
            names.includes(delivery.notification.name) &&
            delivery.person === person &&
            delivery.channel === channel &&
            (delivery.lifecycle.state !== "done" || hasLeft(delivery, after)),
        );
    },
    withReceipt: async ({ channel, receipt }) => {
      check();

      return deliveries.list(`receipt ${channel} ${receipt}`)[0] ?? null;
    },
    due: async ({ known, kinds, now }) => {
      const found = listWaiting().filter(
        (delivery) =>
          delivery.due <= now &&
          kinds.includes(delivery.notification.kind) &&
          isKnown(delivery, known),
      );

      return takeFirst(
        found.sort(
          (one, other) =>
            RANKS[one.notification.kind] - RANKS[other.notification.kind] ||
            one.due - other.due,
        ),
      );
    },
    unknown: async ({ known, before }) =>
      takeFirst(
        listWaiting().filter(
          (delivery) =>
            delivery.due <= before &&
            !known.some((one) => isKnown(delivery, one)) &&
            !listAlike(delivery).some((other) => hasLeft(other, before)),
        ),
      ),
    abandoned: async ({ now }) => {
      const found = listTaken(session).flatMap(({ delivery, lease }) => {
        if (lease.until > now) {
          return [];
        }

        return [delivery];
      });

      return takeFirst(found);
    },
    unconfirmed: async ({ channel, now, max }) => {
      const found = listAsks(session, channel).filter(({ due }) => due <= now);

      return found
        .flatMap(({ delivery }) => {
          if (!tryLock(`delivery ${delivery.id}`)) {
            return [];
          }

          return [delivery];
        })
        .slice(0, max);
    },
    next: async ({ known }) => {
      const waiting = listWaiting();

      const findNext = (isWanted: (delivery: StoredDelivery) => boolean) => {
        const wanted = waiting.filter(isWanted);

        return findMinimum(wanted.map(({ due }) => due));
      };

      return {
        known: known.flatMap((one) => {
          const due = findNext((delivery) => isKnown(delivery, one));

          if (due === null) {
            return [];
          }

          return [{ channel: one.channel, due }];
        }),
        unknown: findNext(
          (delivery) => !known.some((one) => isKnown(delivery, one)),
        ),
        lease: findMinimum(listTaken(session).map(({ lease }) => lease.until)),
        asks: known.flatMap(({ channel }) => {
          const [first] = listAsks(session, channel);

          if (first === undefined) {
            return [];
          }

          return [{ channel, due: first.due }];
        }),
      };
    },
    inLine: async ({ line, before }) => {
      const standing = listLine(line);
      const places = standing.map(({ place }) => place);

      return {
        first: standing[0]?.id ?? null,
        last: places.at(-1) ?? null,
        ahead: places.filter((place) => before === null || place < before)
          .length,
      };
    },
    count: async ({ person, channel, after }) => {
      check();

      return deliveries
        .list(`person ${person}`)
        .filter(
          (delivery) =>
            delivery.channel === channel &&
            (delivery.lifecycle.state === "sending" ||
              delivery.lifecycle.state === "doubtful" ||
              hasLeft(delivery, after)),
        ).length;
    },
    inbox: async ({ person, before, max }) => {
      const items = listInbox(session, person);
      const unseen = items.filter(({ seen }) => seen === null).length;

      if (before === null) {
        return { items: items.slice(0, max), unseen };
      }

      const place = items.findIndex(({ delivery }) => delivery.id === before);

      if (place === -1) {
        return { items: [], unseen };
      }

      return { items: items.slice(place + 1, place + 1 + max), unseen };
    },
    unseen: async ({ person, until }) => {
      const items = listInbox(session, person);

      const place =
        until === null
          ? 0
          : items.findIndex(({ delivery }) => delivery.id === until);

      if (place === -1) {
        return [];
      }

      const shown = items
        .slice(place)
        .flatMap(({ delivery }) => delivery.messages.map(({ id }) => id));

      return messages.pick(shown).flatMap(({ id, seen }) => {
        if (seen !== null) {
          return [];
        }

        return [id];
      });
    },
  };
};
