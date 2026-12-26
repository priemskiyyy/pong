import { refuse } from "src/engine/setup/refuse";
import type { ChannelPlan } from "src/types/internal/ChannelPlan";

/** Goes on from the last channel to the one that it waits for, until one waits for none. */
const follow = (channels: Map<string, ChannelPlan>, passed: string[]) => {
  const next = channels.get(`${passed.at(-1)}`)?.unless ?? null;

  if (next === null) {
    return;
  }

  if (passed.includes(next)) {
    const circle = [...passed.slice(passed.indexOf(next)), next];

    refuse(
      `Channels that wait for each other never go: ${circle.join(" -> ")}`,
    );
  }

  follow(channels, [...passed, next]);
};

export const refuseCircles = (channels: Map<string, ChannelPlan>) => {
  for (const start of channels.keys()) {
    follow(channels, [start]);
  }
};
