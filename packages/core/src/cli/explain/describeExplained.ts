import { describeOutcome } from "src/development/page/describeOutcome";
import { writeTime } from "src/engine/time/writeTime";
import type { Explained } from "src/types/Explained";
import type { Outcome } from "src/types/Outcome";

type Message = Explained<string, string>;

const describe = (outcome: Outcome<string>) => {
  if (outcome.status === "pending") {
    return `It waits until ${writeTime(outcome.until)}`;
  }

  return describeOutcome(outcome);
};

const describeMessage = ({ id, sent, channels }: Message) => {
  const names = Object.keys(channels);
  const width = Math.max(...names.map((name) => name.length));

  const lines = names.flatMap((name) => {
    const entries = channels[name] ?? [];

    if (entries.length === 0) {
      return [`  ${name.padEnd(width)}  Nothing yet`];
    }

    return entries.map(
      ({ at, outcome }) =>
        `  ${name.padEnd(width)}  ${writeTime(at)}  ${describe(outcome)}`,
    );
  });

  return [`${writeTime(sent)}  sent, with the id ${id}`, ...lines].join("\n");
};

/** What became of each message, channel by channel, for a person who reads it. */
export const describeExplained = (
  messages: Message[],
  { name, person }: { name: string; person: string },
) => {
  if (messages.length === 0) {
    return `${name} was never sent to ${person}, or that is older than the history of your store. An app with memory() is only known to its own process: look at its page`;
  }

  return [
    `${name} for ${person}, times in UTC`,
    ...messages.map(describeMessage),
  ].join("\n\n");
};
