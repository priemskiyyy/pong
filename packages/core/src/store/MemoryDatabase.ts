import { DeadlockError } from "src/store/DeadlockError";
import type { Emptied } from "src/store/Emptied";
import { Locks } from "src/store/Locks";
import { MemoryTransaction } from "src/store/MemoryTransaction";
import type { Pace } from "src/store/Pace";
import { Table } from "src/store/Table";
import type { Token } from "src/store/Token";
import type { Choice } from "src/types/internal/Choice";
import type { StoredBatch } from "src/types/StoredBatch";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredEntry } from "src/types/StoredEntry";
import type { StoredMessage } from "src/types/StoredMessage";
import type { StoreTransaction } from "src/types/StoreTransaction";
import { PongError } from "src/utils/PongError";

const ATTEMPTS = 10;

const getReceipts = ({ channel, lifecycle }: StoredDelivery) => {
  if (lifecycle.state !== "done") {
    return [];
  }

  return lifecycle.receipts.map(({ id }) => `receipt ${channel} ${id}`);
};

const getAsks = ({ channel, lifecycle }: StoredDelivery) => {
  if (lifecycle.state !== "done" || lifecycle.asks === null) {
    return [];
  }

  return [`asks ${channel}`];
};

const getLines = ({ waits }: StoredDelivery) => {
  if (waits.for !== "line") {
    return [];
  }

  return [`line ${waits.line}`];
};

/** A database in memory that behaves like Postgres: nobody sees what is not committed, and whoever wants a row that is locked waits. */
export class MemoryDatabase {
  #places = 0;

  locks = new Locks();
  messages = new Table<StoredMessage>(({ name, person }) => [
    "all",
    `name ${name}`,
    `person ${person}`,
  ]);
  emptied = new Table<Emptied>(({ person }) => ["all", `person ${person}`]);
  deliveries = new Table<StoredDelivery>((delivery) => [
    `person ${delivery.person}`,
    `group ${delivery.group}`,
    `state ${delivery.lifecycle.state}`,
    ...getLines(delivery),
    `through ${delivery.channel} ${delivery.notification.name}`,
    ...getReceipts(delivery),
    ...getAsks(delivery),
    ...delivery.messages.map(({ id }) => `message ${id}`),
  ]);
  history = new Table<StoredEntry>(({ message }) => [`message ${message}`]);
  preferences = new Table<Choice & { person: string }>(({ person }) => [
    `person ${person}`,
  ]);
  tokens = new Table<Token>(({ person }) => [`person ${person}`]);
  paces = new Table<Pace>(({ person }) => ["all", `person ${person}`]);
  batches = new Table<StoredBatch>(() => ["all"]);

  /** The order of inserting, over all tables. */
  takePlace = () => {
    this.#places += 1;

    return this.#places;
  };

  open = () => new MemoryTransaction(this);

  /** Whoever loses against another transaction starts again, as the store of a real database does. */
  transaction = async <Value>(
    run: (transaction: StoreTransaction) => Promise<Value>,
  ): Promise<Value> => {
    for (let attempt = 1; ; attempt += 1) {
      const transaction = this.open();

      try {
        const value = await run(transaction);

        transaction.commit();

        return value;
      } catch (error) {
        transaction.rollback();

        if (!(error instanceof DeadlockError) || attempt === ATTEMPTS) {
          throw error;
        }
      }
    }
  };

  join = (transaction: unknown): StoreTransaction => {
    if (
      transaction instanceof MemoryTransaction &&
      transaction.belongsTo(this)
    ) {
      return transaction;
    }

    throw new PongError({
      code: "INVALID_CONFIGURATION",
      message:
        'memory() has no transactions of an app. Pass tx: "none", or in a test the tx of world.transaction()',
    });
  };
}
