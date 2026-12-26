import type { ProviderRequest } from "src/effect/races/types/ProviderRequest";
import { assertUnreachable } from "src/engine/values/assertUnreachable";
import type { Answer } from "src/types/Answer";

type Waiting = {
  request: ProviderRequest;
  resolve: (answer: Answer) => void;
  reject: (error: Error) => void;
};

/** A provider that answers when tear says so. */
export class Post {
  #waiting: Waiting[] = [];
  #isAtRest = false;

  requests: ProviderRequest[] = [];

  send = ({ content }: { content: { title: string } }) =>
    new Promise<Answer>((resolve, reject) => {
      const request: ProviderRequest = {
        id: content.title,
        at: Date.now(),
        answer: "open",
      };

      this.requests.push(request);
      this.#waiting.push({ request, resolve, reject });

      if (this.#isAtRest) {
        this.answer("submitted");
      }
    });

  /** The one that waits longest. */
  answer = (answer: "submitted" | "busy" | "lost") => {
    const waiting = this.#waiting.shift();

    if (waiting === undefined) {
      return;
    }

    const { request, resolve, reject } = waiting;

    request.answer = answer;

    if (answer === "submitted") {
      return resolve({ status: "submitted" });
    }

    if (answer === "busy") {
      return resolve({ status: "busy", after: "10s" });
    }

    if (answer === "lost") {
      return reject(new Error("The connection broke"));
    }

    return assertUnreachable(answer);
  };

  /** From now on it answers at once. */
  rest = () => {
    this.#isAtRest = true;

    while (this.#waiting.length > 0) {
      this.answer("submitted");
    }
  };
}
