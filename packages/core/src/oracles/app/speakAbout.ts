import { assertUnreachable } from "src/engine/values/assertUnreachable";
import type { startApp } from "src/oracles/app/startApp";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { Letter } from "src/oracles/types/Letter";

type World = ReturnType<typeof startApp>["before" | "after"];

type How = { only: ChannelName | null; planned: Date | null; title: string };

const getOptions = <Name extends ChannelName>(
  names: Name[],
  { only, planned }: How,
) => {
  const chosen = names.find((name) => name === only);

  return {
    tx: "none",
    ...(chosen === undefined ? {} : { only: [chosen] }),
    ...(planned === null ? {} : { at: planned }),
  } satisfies { tx: "none"; only?: [Name]; at?: Date };
};

/** Everything that an app can do with one message, whatever notification it belongs to. */
export const speakAbout = (
  { notify }: World,
  { notification, person, id }: Letter,
) => {
  const to = { id: person };

  if (notification === "chat") {
    const which = { to, message: { id }, room: { id: id.slice(0, 1) } };

    return {
      send: (how: How) =>
        notify.chat(which, getOptions(["push", "email"], how)),
      seen: () => notify.chat.seen(which),
      cancel: () => notify.chat.cancel(which),
      explain: () => notify.chat.explain(which),
    };
  }

  const which = { to, id };

  if (notification === "code") {
    return {
      send: (how: How) =>
        notify.code(
          { ...which, code: `secret of ${id}` },
          getOptions(["push", "email", "sms"], how),
        ),
      seen: () => notify.code.seen(which),
      cancel: () => notify.code.cancel(which),
      explain: () => notify.code.explain(which),
    };
  }

  if (notification === "digest") {
    return {
      send: (how: How) =>
        notify.digest(which, getOptions(["push", "email"], how)),
      seen: () => notify.digest.seen(which),
      cancel: () => notify.digest.cancel(which),
      explain: () => notify.digest.explain(which),
    };
  }

  if (notification === "reminder") {
    return {
      send: (how: How) =>
        notify.reminder(
          { ...which, title: how.title },
          getOptions(["push"], how),
        ),
      seen: () => notify.reminder.seen(which),
      cancel: () => notify.reminder.cancel(which),
      explain: () => notify.reminder.explain(which),
    };
  }

  return assertUnreachable(notification);
};
