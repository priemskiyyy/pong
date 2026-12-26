import type { MemoryDatabase } from "src/store/MemoryDatabase";
import type { MemoryTransaction } from "src/store/MemoryTransaction";

type Open = { tx: MemoryTransaction; number: number; inside: Promise<void>[] };

/** The transaction of the app itself. It can stay open while everybody else goes on. */
export class AppTransaction {
  #database;
  #open: Open | null = null;
  #isClosing = false;
  #last = 0;

  committed: { number: number; round: number }[] = [];

  constructor(database: MemoryDatabase) {
    this.#database = database;
  }

  getNumber = () => this.#open?.number ?? null;

  open = () => {
    if (this.#open !== null) {
      return;
    }

    this.#last += 1;
    this.#open = { tx: this.#database.open(), number: this.#last, inside: [] };
    this.#isClosing = false;
  };

  /** Nobody sends into a transaction that somebody else is closing. */
  join = (start: (open: Pick<Open, "tx" | "number">) => Promise<void>) => {
    if (this.#open !== null && !this.#isClosing) {
      this.#open.inside.push(start(this.#open));
    }
  };

  /** Like every app, it waits for what it sent before it commits. */
  close = async (
    { isCommit, getRound }: { isCommit: boolean; getRound: () => number },
    step: (close: () => void) => Promise<void>,
  ) => {
    const open = this.#open;

    if (open === null || this.#isClosing) {
      return;
    }

    this.#isClosing = true;
    await Promise.all(open.inside);
    await step(() => {
      this.#open = null;

      if (!isCommit) {
        open.tx.rollback();

        return;
      }

      open.tx.commit();
      this.committed.push({ number: open.number, round: getRound() });
    });
  };
}
