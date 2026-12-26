import { getFate } from "src/runs/crash/getFate";

const REFUSED = 422;

const RECEIPTS = {
  arrived: 200,
  gone: 410,
  "nobody knows yet": 404,
  "nobody will ever know": 204,
};

/** What really arrived, by thing and channel. The provider of `push` forgets every key, and the others answer the second request like the first. */
export class Mailbox {
  #bodies = new Map<string, string>();
  #arrived = new Map<string, number>();
  #answers = new Map<string, number[]>();

  violations: string[] = [];
  counts = {
    requests: 0,
    repeats: 0,
    batches: 0,
    repeatedBatches: 0,
    unheard: 0,
    receipts: 0,
    dead: 0,
  };

  take = ({
    channel,
    key,
    body,
  }: {
    channel: string;
    key: string;
    body: string;
  }) => {
    const known = this.#bodies.get(`${channel} ${key}`);

    if (channel !== "push" && known !== undefined) {
      this.counts.repeats += 1;

      if (known !== body) {
        this.violations.push(`${channel}: a retry sent something else`);
      }

      return;
    }

    this.#bodies.set(`${channel} ${key}`, body);

    for (const thing of body.split(" ")) {
      this.#add(channel, thing);
    }
  };

  /** Everybody in it gets an answer, and the same one when the batch comes again. */
  takeTogether = (
    { key, body }: { key: string; body: string },
    isRefused: () => boolean,
  ) => {
    const known = this.#answers.get(key);

    if (known !== undefined) {
      this.counts.repeatedBatches += 1;

      if (this.#bodies.get(`mails ${key}`) !== body) {
        this.violations.push("a batch came again, and it was another one");
      }

      return known;
    }

    const answers = body.split("\n").map((thing) => {
      if (isRefused()) {
        return REFUSED;
      }

      this.#add("mail", thing);

      return 200;
    });

    this.counts.batches += 1;
    this.#bodies.set(`mails ${key}`, body);
    this.#answers.set(key, answers);

    return answers;
  };

  /** What it says when somebody asks later about `<phone> <thing>`. */
  readReceipts = (body: string) =>
    body.split("\n").map((id) => {
      const [phone, thing = ""] = id.split(" ");

      if (phone !== "ring1" && phone !== "ring2") {
        this.violations.push("somebody asked about something else");

        return 404;
      }

      if (this.count(phone, thing) === 0) {
        this.violations.push("somebody asked about what nobody sent");
      }

      this.counts.receipts += 1;

      return RECEIPTS[getFate(phone, thing)];
    });

  #add = (channel: string, thing: string) => {
    this.#arrived.set(`${channel} ${thing}`, this.count(channel, thing) + 1);
  };

  count = (channel: string, thing: string) =>
    this.#arrived.get(`${channel} ${thing}`) ?? 0;

  /** Every thing that anybody heard of. */
  listThings = () =>
    new Set([...this.#arrived.keys()].map((key) => key.split(" ")[1] ?? ""));
}
