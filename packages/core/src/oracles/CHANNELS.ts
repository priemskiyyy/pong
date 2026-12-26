import type { ChannelName } from "src/oracles/types/ChannelName";
import type { NotificationName } from "src/oracles/types/NotificationName";

/** The channels of each notification of the app that the oracles look at. */
export const CHANNELS: { [Name in NotificationName]: ChannelName[] } = {
  chat: ["push", "email"],
  code: ["push", "email", "sms"],
  digest: ["push", "email"],
  reminder: ["push"],
};
