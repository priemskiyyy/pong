import { assertUnreachable } from "src/engine/values/assertUnreachable";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { Answered } from "src/races/types/Answered";
import type { ProviderRequest } from "src/races/types/ProviderRequest";
import type { Answer } from "src/types/Answer";
import type { Outgoing } from "src/types/Outgoing";

type Letter = Outgoing<string, { title: string }>;

/** One connection. The server hears everything about it at once, or nothing. */
type Connection = {
  owner: string;
  requests: ProviderRequest[];
  /** What the provider will say about each of them. */
  said: Map<number, Answered>;
  resolve: (answers: (Answer<"webhook"> | Error)[]) => void;
  fail: () => void;
};

/** All three providers. Every request stays open until somebody decides what becomes of it. */
export class Provider {
  #getMinute;
  #connections: Connection[] = [];
  /** How many connections there were when each server began what it does now. */
  #begun = new Map<string, number>();
  #isAtRest = false;

  requests: ProviderRequest[] = [];

  constructor(getMinute: (time?: Date) => number) {
    this.#getMinute = getMinute;
  }

  createSend =
    (owner: string, channel: ChannelName) =>
    async (letter: Letter): Promise<Answer<"webhook">> => {
      const [answer = this.#breakOne()] = await this.#connect(
        { owner, channel },
        [letter],
        null,
      );

      if (answer instanceof Error) {
        throw answer;
      }

      return answer;
    };

  createSendBatch =
    (owner: string, channel: ChannelName) =>
    ({ key, messages }: { key: string; messages: Letter[] }) =>
      this.#connect({ owner, channel }, messages, key);

  find = (number: number) => {
    const request = this.requests[number - 1];

    if (request === undefined) {
      throw new Error(`There is no request ${number}`);
    }

    return request;
  };

  /** It has all of them now, and has not said so yet. Whom it said no to before, it does not take. */
  take = (number: number) => {
    const connection = this.#findConnection(number);

    connection.said.clear();

    for (const request of connection.requests) {
      const hasRefused = this.requests.some(
        ({ key, answer }) => key === request.key && answer === "refused",
      );

      request.isTaken = request.isTaken || !hasRefused;
    }
  };

  /** The server hears it when there is something to say about everybody. */
  answer = (number: number, answer: Answered | "unwanted") => {
    const request = this.find(number);

    if (request.answer !== "open") {
      return;
    }

    request.isUnwanted = answer === "unwanted";

    const connection = this.#findConnection(number);
    const { said, requests } = connection;

    said.set(number, answer === "unwanted" ? "refused" : answer);

    if (answer === "lost") {
      this.#lose(connection, "lost");

      return;
    }

    if (said.size < requests.length) {
      return;
    }

    for (const request of requests) {
      request.answer = said.get(request.number) ?? "yes";
      request.isTaken = request.isTaken || request.answer === "yes";
    }

    connection.resolve(requests.map(this.#toAnswer));
  };

  /** Pong waits for thirty seconds. Whatever was still open then may have arrived. */
  timeOut = () => {
    for (const { number } of this.requests) {
      this.answer(number, "lost");
    }
  };

  /** From now on, this server does something new. */
  begin = (owner: string) => {
    this.#begun.set(owner, this.#connections.length);
  };

  /** Time went by before this server wrote down what it heard. */
  delay = (owner: string) => {
    for (const { requests } of this.#listUnwritten(owner)) {
      for (const request of requests) {
        request.heard = request.heard === "in time" ? "late" : request.heard;
      }
    }
  };

  /** Nobody waits for these answers any more. */
  abandon = (owner: string) => {
    for (const connection of this.#listUnwritten(owner)) {
      for (const request of connection.requests) {
        request.heard = "perhaps";
      }

      this.#lose(connection, "orphan");
    }
  };

  /** From now on, everything is taken at once. */
  rest = () => {
    this.#isAtRest = true;

    for (const { number } of this.requests) {
      this.answer(number, "yes");
    }
  };

  /** Whoever remembers keys has one receipt for each of them. */
  getReceipt = ({ channel, key, number }: ProviderRequest) => {
    if (channel === "email") {
      return `receipt of ${key}`;
    }

    return `receipt of ${number}`;
  };

  #connect = (
    { owner, channel }: { owner: string; channel: ChannelName },
    letters: Letter[],
    batch: string | null,
  ) =>
    new Promise<(Answer<"webhook"> | Error)[]>((resolve, reject) => {
      const titles = letters.map(({ content }) => content.title);

      const requests = letters.map(
        ({ key, content, expires }, index): ProviderRequest => ({
          number: this.requests.length + index + 1,
          owner,
          channel,
          key: batch === null ? key : `${batch} ${index + 1}`,
          ids: content.title.split(" "),
          batch: batch === null ? null : { key: batch, ids: titles },
          time: this.#getMinute(),
          expires: this.#getMinute(expires),
          isTaken: false,
          answer: "open",
          isUnwanted: false,
          heard: "in time",
          told: [],
        }),
      );

      this.requests.push(...requests);
      this.#connections.push({
        owner,
        requests,
        said: new Map(),
        resolve,
        fail: () => reject(this.#breakOne()),
      });

      if (this.#isAtRest) {
        requests.forEach(({ number }) => this.answer(number, "yes"));
      }
    });

  #findConnection = (number: number) => {
    const found = this.#connections.find(({ requests }) =>
      requests.some((request) => request.number === number),
    );

    if (found === undefined) {
      throw new Error(`Nobody asked for request ${number}`);
    }

    return found;
  };

  /** What this server may not have written down yet. It does one thing after the other, except for a channel with batches. */
  #listUnwritten = (owner: string) => {
    const all = this.#connections.filter((one) => one.owner === owner);
    const begun = this.#connections.slice(this.#begun.get(owner) ?? 0);

    return all.filter(
      (one, index) =>
        index === all.length - 1 ||
        (begun.includes(one) &&
          one.requests.some(({ channel }) => channel === "email")),
    );
  };

  /** The connection breaks. What the provider would have said yes to, it has. */
  #lose = ({ requests, said, fail }: Connection, answer: "lost" | "orphan") => {
    for (const request of requests) {
      if (request.answer === "open") {
        request.answer = answer;
        request.isTaken = request.isTaken || said.get(request.number) === "yes";
      }
    }

    fail();
  };

  #breakOne = () => new Error("The connection broke");

  #toAnswer = (request: ProviderRequest): Answer<"webhook"> | Error => {
    const { answer } = request;

    if (answer === "yes") {
      return { status: "submitted", id: this.getReceipt(request) };
    }

    if (answer === "refused") {
      return {
        status: "rejected",
        reason: request.isUnwanted ? "unwanted" : "refused",
      };
    }

    if (answer === "busy") {
      return { status: "busy" };
    }

    if (answer === "silent") {
      return this.#breakOne();
    }

    if (answer === "open" || answer === "orphan" || answer === "lost") {
      throw new Error(`Nobody hears "${answer}"`);
    }

    return assertUnreachable(answer);
  };
}
