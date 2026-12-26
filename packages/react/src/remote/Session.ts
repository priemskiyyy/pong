import { askServer } from "src/remote/askServer";
import { isRecord } from "src/remote/isRecord";
import { toError } from "src/remote/toError";
import type { Order } from "src/types/internal/Order";
import type { PongReactOptions } from "src/types/PongReactOptions";
import type { Saved } from "src/types/Saved";

/** What belongs to one person, and has to go when somebody else signs in. */
type Belonging = { forget: () => void; fail: (error: Error) => void };

const MOST_STRANGERS = 3;
const SIGNED_OUT = [401, 403];

/** The way to the server, for one person at a time. Nothing of one person ever ends up with another. */
export class Session {
  #options: PongReactOptions;
  #person: string | null = null;
  #strangers = 0;
  #isAskingAgain = false;
  #belongings: Belonging[] = [];

  constructor(options: PongReactOptions) {
    this.#options = options;
  }

  add = (belonging: Belonging) => {
    this.#belongings.push(belonging);
  };

  /** Whoever was signed in is not any more. */
  reset = () => {
    this.#strangers = 0;
    this.#forget();
  };

  ask = async <Value extends { person: string }>(
    search: string,
    {
      read,
      isWanted,
    }: {
      read: (value: unknown) => Value | null;
      isWanted: () => boolean;
    },
  ): Promise<Value> => {
    const { url } = this.#options;

    if (!this.#isAskingAgain) {
      this.#strangers = 0;
    }

    const { status, value } = await askServer(this.#options, { search });

    if (status !== 200) {
      const error = new Error(`${url} answered with ${status}`);

      if (SIGNED_OUT.includes(status) && isWanted()) {
        this.#fail(error);
      }

      throw error;
    }

    const answer = read(value);

    if (answer === null) {
      throw new Error(`What answers at ${url} is not served.respond()`);
    }

    // What was asked before somebody else signed in says nothing about who is there now.
    if (isWanted()) {
      this.#meet(answer.person);
    }

    return answer;
  };

  /** Only for this person. If somebody else is signed in by the time it arrives, the server refuses it, and the next answer says who it is. */
  send = async (person: string, order: Order): Promise<Saved> => {
    const { url } = this.#options;

    try {
      const { status, value } = await askServer(this.#options, {
        body: JSON.stringify({ ...order, person }),
      });

      if (status !== 200) {
        throw new Error(`${url} answered with ${status}`);
      }

      // The login page of a hotel answers with 200 as well.
      if (!isRecord(value) || value.status !== "done") {
        throw new Error(`What answers at ${url} is not served.respond()`);
      }

      return { status: "saved" };
    } catch (error) {
      return { status: "failed", error: toError(error) };
    }
  };

  #meet = (person: string) => {
    if (this.#person === null) {
      this.#person = person;

      return;
    }

    if (this.#person === person) {
      this.#strangers = 0;

      return;
    }

    this.#meetStranger();
  };

  #meetStranger = () => {
    this.#strangers += 1;

    if (this.#strangers < MOST_STRANGERS) {
      this.#forget();

      return;
    }

    // Asking again would go on forever, for example if `as` makes up a new id for every request.
    this.#fail(
      new Error(`${this.#options.url} answers for somebody else each time`),
    );
  };

  #fail = (error: Error) => {
    this.#strangers = 0;
    this.#person = null;

    for (const { fail } of this.#belongings) {
      fail(error);
    }
  };

  #forget = () => {
    this.#person = null;
    this.#isAskingAgain = true;

    for (const { forget } of this.#belongings) {
      forget();
    }

    this.#isAskingAgain = false;
  };
}
