/** Two transactions wait for each other. One of them has to give up, as in Postgres. */
export class DeadlockError extends Error {
  override name = "DeadlockError";

  constructor() {
    super("Two transactions wait for each other");
  }
}
