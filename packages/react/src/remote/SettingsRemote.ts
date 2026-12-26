import { applyChange } from "src/remote/applyChange";
import { Copy } from "src/remote/Copy";
import { readSwitches } from "src/remote/readSwitches";
import type { Session } from "src/remote/Session";
import type { Copied } from "src/types/internal/Copied";
import type { OpenSettings } from "src/types/internal/OpenSettings";
import type { Switches } from "src/types/internal/Switches";
import type { Saved } from "src/types/Saved";
import type { SettingsChange } from "src/types/SettingsChange";
import type { SettingsView } from "src/types/SettingsView";

type Waiting = {
  person: string;
  change: SettingsChange<OpenSettings>;
  resolve: (saved: Saved) => void;
};

const change = (
  { settings, ...switches }: Switches,
  waiting: Waiting,
): Switches => ({
  ...switches,
  settings: applyChange(settings, waiting.change),
});

/** The switches of whoever is signed in. */
export class SettingsRemote {
  #session: Session;
  #copy: Copy<Switches, SettingsView<OpenSettings>>;
  /** What is on the screen already and not on the server. One after the other, or the first tap could arrive last. */
  #waiting: Waiting[] = [];

  constructor(session: Session) {
    this.#session = session;
    this.#copy = new Copy({
      ask: (_known, isWanted) =>
        session.ask("show=settings", { read: readSwitches, isWanted }),
      join: (_known, answer) => answer,
      show: (state) => this.#show(state),
    });
    session.add({ forget: this.#forget, fail: this.#fail });
  }

  subscribe = (handleChange: () => void) => this.#copy.subscribe(handleChange);
  getView = () => this.#copy.getView();
  refresh = () => this.#copy.refresh();

  #show = (state: Copied<Switches>): SettingsView<OpenSettings> => {
    if (state.status === "loading") {
      return state;
    }

    if (state.status === "failed") {
      return { ...state, retry: this.#copy.retry };
    }

    const { person } = state.value;
    const { settings } = this.#waiting.reduce(change, state.value);

    return {
      status: "ready",
      settings,
      change: (next) => this.#change(person, next),
    };
  };

  #clear = () => {
    const waiting = this.#waiting;

    this.#waiting = [];

    for (const [index, { resolve }] of waiting.entries()) {
      // Only the first one has left.
      const what = index === 0 ? "nobody knows if this was" : "this was not";

      resolve({
        status: "failed",
        error: new Error(`The session is another one now, and ${what} saved`),
      });
    }
  };

  #forget = () => {
    this.#clear();
    this.#copy.forget();
  };

  #fail = (error: Error) => {
    this.#clear();
    this.#copy.fail(error);
  };

  #change = (person: string, next: SettingsChange<OpenSettings>) =>
    new Promise<Saved>((resolve) => {
      this.#waiting = [...this.#waiting, { person, change: next, resolve }];
      this.#copy.publish();

      if (this.#waiting.length === 1) {
        this.#sendNext().catch(this.#fail);
      }
    });

  #sendNext = async (): Promise<void> => {
    const [first] = this.#waiting;

    if (first === undefined) {
      this.#copy.refresh();

      return;
    }

    const saved = await this.#session.send(first.person, {
      type: "prefer",
      ...first.change,
    });

    // Somebody else has signed in since then, and this one was told already.
    if (this.#waiting[0] !== first) {
      return;
    }

    this.#waiting = this.#waiting.slice(1);
    this.#copy.change((known) => {
      if (saved.status === "failed") {
        return known;
      }

      return change(known, first);
    });
    first.resolve(saved);

    return this.#sendNext();
  };
}
