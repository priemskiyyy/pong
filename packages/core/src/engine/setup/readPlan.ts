import { toMilliseconds } from "src/engine/values/toMilliseconds";
import type { ChannelPlan } from "src/types/internal/ChannelPlan";
import type { NotificationDefinition } from "src/types/internal/NotificationDefinition";

type Use = NonNullable<NotificationDefinition["channels"][string]>;
type Long = Extract<Use, { when?: unknown }>;

const isLong = (use: Use): use is Long =>
  use !== "now" && !("after" in use) && !("unless" in use);

/** A channel can be only a time, or say more. Both forms mean the same. */
const split = (use: Use): Long => {
  if (isLong(use)) {
    return use;
  }

  return { when: use };
};

export const readPlan = (use: Use): ChannelPlan => {
  const { when = "now", content = null, default: standard } = split(use);
  const plan = { content, startsOff: standard === "off" };

  if (when === "now") {
    return { ...plan, after: 0, unless: null };
  }

  const { after = "0s", unless = "seen" } = when;

  return {
    ...plan,
    after: toMilliseconds(after),
    unless: unless === "seen" ? null : unless,
  };
};
