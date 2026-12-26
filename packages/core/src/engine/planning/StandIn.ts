import { assertUnreachable } from "src/engine/values/assertUnreachable";
import { toJson } from "src/engine/values/toJson";
import { toStableJson } from "src/engine/values/toStableJson";
import type { Answer } from "src/types/Answer";
import type { ChannelImplementation } from "src/types/internal/ChannelImplementation";
import type { Taken } from "src/types/internal/Taken";
import type { Outgoing } from "src/types/Outgoing";
import type { Trouble } from "src/types/Trouble";

/** Somebody in the place of a provider. It hands on what it got, and does what it was told to do. */
export class StandIn {
  #channel;
  #now;
  #take;
  #accepted = new Set<string>();
  #written = new Map<string, unknown>();

  /** What the next ones run into, one after the other. */
  troubles: Trouble[] = [];

  constructor(
    channel: ChannelImplementation,
    now: () => number,
    take: (taken: Taken) => unknown,
  ) {
    this.#channel = channel;
    this.#now = now;
    this.#take = take;
  }

  next = (trouble: Trouble) => {
    this.troubles.push(trouble);
  };

  /** The channel itself, with everything but its `send`. Nobody asks the real provider for receipts, either. */
  getChannel = (): ChannelImplementation => ({
    ...this.#channel,
    confirms: this.#channel.confirms === "webhook" ? "webhook" : "never",
    send: this.#send,
    batch: null,
  });

  /** A test wants to see what was written, not the HTML that became of it. Nobody else does, and an app that runs all day would keep every email twice. */
  getTestChannel = (): ChannelImplementation => ({
    ...this.getChannel(),
    render: this.#render,
  });

  #render = async (content: unknown) => {
    const { render } = this.#channel;
    const rendered = render === null ? content : await render(content);

    this.#written.set(toStableJson(toJson(rendered)), content);

    return rendered;
  };

  #send = async (message: Outgoing): Promise<Answer> => {
    const trouble = this.troubles.shift();

    if (trouble === "busy") {
      return { status: "busy" };
    }

    if (
      trouble === "refused" ||
      trouble === "address-gone" ||
      trouble === "unwanted"
    ) {
      return { status: "rejected", reason: trouble };
    }

    if (trouble === "timeout") {
      throw new DOMException("The provider did not answer", "TimeoutError");
    }

    this.#accept(message);

    if (trouble === "crash-after-submit") {
      throw new Error("The connection broke after the provider took it");
    }

    if (trouble !== undefined) {
      return assertUnreachable(trouble);
    }

    return { status: "submitted", id: message.key };
  };

  /** Whoever remembers keys takes the same one only once. */
  #accept = ({ key, address, content, notification }: Outgoing) => {
    if (this.#channel.remembers !== null && this.#accepted.has(key)) {
      return;
    }

    this.#accepted.add(key);
    this.#take({
      id: key,
      at: new Date(this.#now()),
      notification: notification.name,
      address,
      content,
      written: this.#written.get(toStableJson(toJson(content))) ?? content,
    });
  };
}
