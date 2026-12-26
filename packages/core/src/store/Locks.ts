import { DeadlockError } from "src/store/DeadlockError";

type Held = { owner: object; waiting: { owner: object; enter: () => void }[] };

/** Names that only one transaction holds at a time. Whoever wants one that is taken waits, in the order of asking. */
export class Locks {
  #held = new Map<string, Held>();
  #wanted = new Map<object, Set<string>>();

  take = async (owner: object, name: string) => {
    if (this.tryTake(owner, name)) {
      return;
    }

    if (this.#leadsTo(name, owner, new Set())) {
      throw new DeadlockError();
    }

    const wanted = this.#wanted.get(owner) ?? new Set();

    this.#wanted.set(owner, wanted.add(name));

    await new Promise<void>((resolve) => {
      this.#held.get(name)?.waiting.push({ owner, enter: resolve });
    });

    wanted.delete(name);
  };

  tryTake = (owner: object, name: string) => {
    const held = this.#held.get(name);

    if (held === undefined) {
      this.#held.set(name, { owner, waiting: [] });

      return true;
    }

    return held.owner === owner;
  };

  release = (owner: object) => {
    this.#wanted.delete(owner);

    for (const [name, held] of this.#held) {
      held.waiting = held.waiting.filter((waiter) => waiter.owner !== owner);

      if (held.owner === owner) {
        this.#passOn(name, held);
      }
    }
  };

  #passOn = (name: string, held: Held) => {
    const next = held.waiting[0];

    if (next === undefined) {
      this.#held.delete(name);

      return;
    }

    held.owner = next.owner;
    held.waiting = held.waiting.filter(({ owner }) => owner !== next.owner);
    next.enter();
  };

  /** Does the one who holds this name wait, over any number of others, for this owner? */
  #leadsTo = (name: string, owner: object, seen: Set<string>): boolean => {
    const holder = this.#held.get(name)?.owner;

    if (holder === undefined || seen.has(name)) {
      return false;
    }

    if (holder === owner) {
      return true;
    }

    seen.add(name);

    return [...(this.#wanted.get(holder) ?? [])].some((wanted) =>
      this.#leadsTo(wanted, owner, seen),
    );
  };
}
