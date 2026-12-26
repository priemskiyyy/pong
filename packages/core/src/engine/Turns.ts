/** Two sends at the same time in one transaction of the app, such as in a `Promise.all`, go one after the other. A lock does not help there, because the transaction has it already. */
export class Turns {
  #last = new WeakMap<object, Promise<unknown>>();

  take = async <Value>(transaction: object, run: () => Promise<Value>) => {
    const before = this.#last.get(transaction) ?? Promise.resolve();
    const turn = before.then(run, run);

    this.#last.set(transaction, turn);

    return turn;
  };
}
