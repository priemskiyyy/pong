import { toError } from "src/remote/toError";
import { watchReturn } from "src/remote/watchReturn";
import type { Copied } from "src/types/internal/Copied";

type CopyOptions<Value, View> = {
  ask: (known: Value | null, isWanted: () => boolean) => Promise<Value>;
  /** What is known after an answer. */
  join: (known: Value | null, answer: Value) => Value;
  /** What the screen shows of it. */
  show: (state: Copied<Value>) => View;
  /** What else there is about it goes with it. */
  clear?: () => void;
};

/** A copy of something on the server, for as long as a screen shows it. */
export class Copy<Value, View> {
  #options: CopyOptions<Value, View>;
  #state: Copied<Value> = { status: "loading" };
  #view: View;
  #listeners = new Set<() => void>();
  #stopWatching: (() => void) | null = null;
  // Requests are numbered. An answer counts if none that is newer, and no change, came before it.
  #asks = { last: 0, done: 0 };

  constructor(options: CopyOptions<Value, View>) {
    this.#options = options;
    this.#view = options.show(this.#state);
  }

  subscribe = (handleChange: () => void) => {
    this.#listeners.add(handleChange);

    if (this.#stopWatching === null) {
      this.#stopWatching = watchReturn(this.refresh);
      this.#ask().catch(this.fail);
    }

    return () => {
      this.#listeners.delete(handleChange);
      // StrictMode, and one screen after another, leave and come back in the same breath.
      queueMicrotask(this.#leave);
    };
  };

  getView = () => this.#view;

  /** `null` as long as nobody knows it. */
  read = () => {
    if (this.#state.status !== "ready") {
      return null;
    }

    return this.#state.value;
  };

  /** Asks again, if a screen shows it. What is there stays until the answer comes. */
  refresh = () => {
    if (this.#stopWatching !== null) {
      this.#ask().catch(this.fail);
    }
  };

  retry = () => {
    this.#set({ status: "loading" });
    this.refresh();
  };

  /** The server knows something new by now, and so whatever it said before is out of date. */
  change = (toNext: (known: Value) => Value) => {
    this.#asks.done = this.#asks.last;
    this.extend(toNext);
  };

  /** Puts more below what is there. A newer answer that is on its way still counts. */
  extend = (toNext: (known: Value) => Value) => {
    if (this.#state.status === "ready") {
      this.#set({ status: "ready", value: toNext(this.#state.value) });
    }
  };

  forget = () => {
    this.#drop({ status: "loading" });
    this.refresh();
  };

  fail = (cause: unknown) => {
    // A screen that opens later asks for itself, and starts with nothing.
    if (this.#stopWatching === null) {
      this.#drop({ status: "loading" });

      return;
    }

    this.#drop({ status: "failed", error: toError(cause) });
  };

  /** Shows it again, for example because something is on its way to the server. */
  publish = () => this.#set(this.#state);

  #set = (state: Copied<Value>) => {
    this.#state = state;
    this.#view = this.#options.show(state);

    for (const handleChange of this.#listeners) {
      handleChange();
    }
  };

  #drop = (state: Copied<Value>) => {
    this.#asks.done = this.#asks.last;
    this.#options.clear?.();
    this.#set(state);
  };

  #ask = async () => {
    const number = this.#asks.last + 1;
    const isWanted = () => number > this.#asks.done;

    this.#asks.last = number;

    try {
      const { ask, join } = this.#options;
      const answer = await ask(this.read(), isWanted);

      if (isWanted()) {
        this.#asks.done = number;
        this.#set({ status: "ready", value: join(this.read(), answer) });
      }
    } catch (error) {
      // What is on the screen is better than nothing, and a newer request may still work.
      if (
        isWanted() &&
        number === this.#asks.last &&
        this.#state.status !== "ready"
      ) {
        this.#set({ status: "failed", error: toError(error) });
      }
    }
  };

  #leave = () => {
    if (this.#listeners.size > 0 || this.#stopWatching === null) {
      return;
    }

    this.#stopWatching();
    this.#stopWatching = null;
    this.forget();
  };
}
