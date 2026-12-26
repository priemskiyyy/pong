import { readRows } from "src/development/outbox/readRows";
import type { Engine } from "src/types/internal/Engine";

/** When something happened in this store the last time, or 0. */
export const findLatest = async (engine: Engine) => {
  const { messages, entries } = await readRows(engine);

  const times = [
    ...[...messages.values()].map(({ sent }) => sent),
    ...[...entries.values()].flatMap((channels) =>
      [...channels.values()].map(({ at }) => at),
    ),
  ];

  return times.reduce((latest, time) => Math.max(latest, time), 0);
};
