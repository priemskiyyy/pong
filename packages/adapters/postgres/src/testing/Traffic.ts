/** Counts what is under way to the database, so that a test knows when nothing moves any more. */
export class Traffic {
  /** How many wait for an answer right now. */
  open = 0;
  /** Goes up with every beginning and every end. */
  changes = 0;

  follow = async <Value>(run: () => Promise<Value>) => {
    this.open += 1;
    this.changes += 1;

    try {
      return await run();
    } finally {
      this.open -= 1;
      this.changes += 1;
    }
  };
}
