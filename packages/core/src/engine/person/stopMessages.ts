import { compareRows } from "src/engine/compareRows";
import { getToday } from "src/engine/getToday";
import { withdraw } from "src/engine/person/withdraw";
import { announce } from "src/engine/settling/announce";
import { readPersonKey } from "src/engine/values/readPersonKey";
import type { Engine } from "src/types/internal/Engine";
import type { StoredMessage } from "src/types/StoredMessage";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Somebody saw these messages, or they were cancelled. What still waits is dropped, and what was cancelled may be sent again. */
export const stopMessages = async (
  engine: Engine,
  by: "seen" | "cancelled",
  find: (transaction: StoreTransaction) => Promise<StoredMessage[]>,
) => {
  const { app, store, environment, reporter } = engine;

  const { fresh, withdrawn, now } = await store.transaction(
    async (transaction) => {
      const now = environment.now();
      const messages = await find(transaction);

      const fresh = messages.filter(({ seen, key }) => {
        if (by === "seen") {
          return seen === null;
        }

        return key !== null;
      });

      for (const { id } of [...fresh].sort(compareRows)) {
        await transaction.messages.change(
          id,
          by === "seen" ? { seen: now } : { key: null },
        );
      }

      const withdrawn = await withdraw(transaction, {
        ids: messages.map(({ id }) => id),
        by,
        now,
      });

      return { fresh, withdrawn, now };
    },
  );

  if (by === "seen") {
    reporter.report(
      fresh.flatMap(({ name, person }) => {
        const today = getToday(app, name);
        const notification = app.notifications.get(today);

        if (notification === undefined) {
          return [];
        }

        return [
          {
            type: "seen",
            at: new Date(now),
            notification: { name: today, kind: notification.kind },
            to: readPersonKey(person),
          },
        ];
      }),
    );
  }

  for (const { delivery, entries } of withdrawn) {
    announce(engine, delivery, entries);
  }
};
