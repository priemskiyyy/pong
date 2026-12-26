import type { ChannelPlan } from "src/types/internal/ChannelPlan";

/** When a channel is due. One that waits for another is not due before that one. */
export const getStart = (
  channels: Map<string, ChannelPlan>,
  channel: string,
  at: number,
): number => {
  const plan = channels.get(channel);

  if (plan === undefined) {
    return at;
  }

  if (plan.unless === null) {
    return at + plan.after;
  }

  return getStart(channels, plan.unless, at);
};
