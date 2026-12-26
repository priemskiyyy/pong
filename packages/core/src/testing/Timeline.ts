import { listWaiting } from "src/development/outbox/listWaiting";
import { readRows } from "src/development/outbox/readRows";
import { writeTime } from "src/engine/time/writeTime";
import { assertUnreachable } from "src/engine/values/assertUnreachable";
import { describeEvent } from "src/testing/describeEvent";
import type { Engine } from "src/types/internal/Engine";
import type { PongEvent } from "src/types/PongEvent";

type Message = { notification: string; channel: string | null; to: string };

const writeLine = (at: Date, text: string) => `${writeTime(at)}  ${text}`;

const writeMessage = ({ notification, channel, to }: Message) => {
  if (channel === null) {
    return `${notification} for ${to}`;
  }

  return `${notification} by ${channel} for ${to}`;
};

type Waiting = ReturnType<typeof listWaiting>[number];

const describeWait = ({ unless, ...waiting }: Waiting) => {
  if (waiting.for === "channel") {
    return `waits for ${unless}`;
  }

  if (waiting.for === "line") {
    return "waits for its turn";
  }

  if (waiting.for === "time") {
    return "waits until then";
  }

  return assertUnreachable(waiting.for);
};

/** Writes down what happens in the world of a test, for whoever has to understand it. */
export class Timeline {
  #engine;
  #past: string[] = [];

  constructor(engine: Engine) {
    this.#engine = engine;
    engine.reporter.listen(this.#handleEvent);
  }

  /** The sends of a transaction are heard before it is committed. */
  addRollback = () => {
    this.#past.push(
      writeLine(
        this.#getNow(),
        "rolled back, with everything that was sent in it",
      ),
    );
  };

  write = async () => {
    const { app } = this.#engine;

    const waiting = listWaiting(app, await readRows(this.#engine)).sort(
      (one, other) => one.until.getTime() - other.until.getTime(),
    );

    const future = waiting.map((one) => {
      const { until, notification, channel, to } = one;

      const message = writeMessage({
        notification,
        channel,
        to: to === null ? "nobody" : `${to.who} ${JSON.stringify(to.id)}`,
      });

      return writeLine(until, `${message}: ${describeWait(one)}`);
    });

    return [...this.#past, writeLine(this.#getNow(), "now"), ...future].join(
      "\n",
    );
  };

  #getNow = () => new Date(this.#engine.environment.now());

  #handleEvent = (event: PongEvent) => {
    const { at, notification, to } = event;
    // After a deploy, it can be one that only another version of the app serves.
    const served = this.#engine.app.notifications.get(notification.name);
    const id = JSON.stringify(to.id);

    const message = writeMessage({
      notification: notification.name,
      channel: "channel" in event ? event.channel : null,
      to: served === undefined ? id : `${served.who} ${id}`,
    });

    this.#past.push(writeLine(at, `${message}: ${describeEvent(event)}`));
  };
}
