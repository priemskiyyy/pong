import { readMemory } from "src/engine/readMemory";
import { refuse } from "src/engine/setup/refuse";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { ReservedField } from "src/types/internal/ReservedField";
import type { Setup } from "src/types/internal/Setup";
import type { Unlock } from "src/types/Unlock";

const RESERVED = {
  to: true,
  now: true,
  count: true,
  all: true,
  unsubscribe: true,
} satisfies { [Name in ReservedField]: true };

/** Everything that would go wrong much later, at night, with somebody waiting for a message. */
export const checkNotification = (
  { store, channels, people, plugins }: Setup,
  name: string,
  notification: NotificationImplementation,
) => {
  const { kind, who, fields, limit, group, expires, again } = notification;
  const memory = readMemory(store);

  const unlocked = new Set<Unlock>(
    plugins.flatMap(({ unlocks }) => unlocks?.type ?? []),
  );

  if (!people.has(who)) {
    refuse(`${name} goes to "${who}", and there is no people.${who}`);
  }

  if (kind === "news" && !unlocked.has("news")) {
    refuse(`${name} is news. Add consent() to plugins`);
  }

  if (notification.channels.size === 0) {
    refuse(`${name} has no channel`);
  }

  if (limit !== null && !(limit.max >= 1)) {
    refuse(`${name} has a limit that lets nothing through`);
  }

  if (limit?.within === 0) {
    refuse(`${name} has a limit that lets everything through`);
  }

  if (group?.within === 0) {
    refuse(`${name} has a group that collects nothing`);
  }

  if (group !== null && group.within > memory.messages) {
    refuse(
      `${name} has a group that lasts longer than the history of its store`,
    );
  }

  if (limit !== null && limit.within > memory.messages + memory.keys) {
    refuse(
      `${name} has a limit that counts longer than its store remembers a message`,
    );
  }

  if (again !== null && again.after > memory.messages + memory.keys) {
    refuse(
      `${name} may be sent again later than its store remembers a message`,
    );
  }

  if (expires === 0) {
    refuse(`${name} expires at once, so it would never be sent`);
  }

  for (const [field, { type }] of fields) {
    if (field in RESERVED) {
      refuse(`${name} cannot have a field "${field}": that is a word of Pong`);
    }

    if (type === "secret" && !unlocked.has("secrets")) {
      refuse(`${name} has a secret. Add secrets() to plugins`);
    }
  }

  for (const [channel, { unless, startsOff }] of notification.channels) {
    if (!channels.has(channel)) {
      refuse(`${name} uses "${channel}", and there is no such channel`);
    }

    if (unless !== null && !notification.channels.has(unless)) {
      refuse(
        `${name}: ${channel} waits for "${unless}", which it does not use`,
      );
    }

    if (startsOff && !unlocked.has("preferences")) {
      refuse(
        `${name}: ${channel} is off by default. Add preferences() to plugins`,
      );
    }
  }
};
