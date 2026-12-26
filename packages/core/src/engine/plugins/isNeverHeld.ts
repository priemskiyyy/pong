import type { Moment } from "src/types/Moment";

/** It must not wait, or it makes no sound anyway. */
export const isNeverHeld = ({
  notification,
  channel,
}: Pick<Moment, "notification" | "channel">) =>
  notification.kind === "urgent" || channel.silent;
