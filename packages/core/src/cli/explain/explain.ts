import { describeExplained } from "src/cli/explain/describeExplained";
import { readPerson } from "src/cli/explain/readPerson";
import type { End } from "src/cli/types/End";
import type { Io } from "src/cli/types/Io";
import type { Request } from "src/cli/types/Request";
import { getToday } from "src/engine/getToday";
import { refuse } from "src/engine/setup/refuse";
import type { Preview } from "src/types/Preview";

/** `pong explain user:bob chat.newMessage`: asks the database of the app what became of it. */
export const explain = async (
  preview: Preview,
  { words, json }: Request,
  io: Io,
): Promise<End> => {
  const { implementation, explain } = preview["~pong"].served["~pong"];
  const [person = "", given = ""] = words;
  const name = getToday(implementation, given);
  const notification = implementation.notifications.get(name);

  if (notification === undefined) {
    const names = [...implementation.notifications.keys()].join(", ");

    return refuse(`Nobody serves ${name}. There is ${names}`);
  }

  const { who, ids } = readPerson(person);

  if (who !== notification.who) {
    return refuse(
      `${name} goes to a ${notification.who}, so ask for ${notification.who}:<id>`,
    );
  }

  const found = await Promise.all(
    ids.map((id) => explain(name, { to: { id } })),
  );

  const messages = found.flat();

  if (json) {
    await io.out(JSON.stringify({ messages }, null, 2));
  } else {
    await io.out(describeExplained(messages, { name, person }));
  }

  if (messages.length === 0) {
    return 1;
  }

  return 0;
};
