import type { Engine } from "src/types/internal/Engine";

/** Whoever takes a delivery pays for one request. If it becomes more of them, the channel rests longer. */
export const payForMore = async (
  { app, store, environment }: Engine,
  channel: string,
  requests: number,
) => {
  const pause = app.channels.get(channel)?.pace.total ?? 0;

  if (pause === 0 || requests === 0) {
    return;
  }

  await store.transaction(async (transaction) => {
    await transaction.lock(`pace ${channel}`);

    const { free } = await transaction.pace.read(channel);

    await transaction.pace.write({
      name: channel,
      free: Math.max(free, environment.now()) + pause * requests,
      person: null,
    });
  });
};
