import type { Expo } from "expo-server-sdk";

/** The part of the SDK that sends, and that asks what became of it. */
export type ExpoClient = Pick<
  Expo,
  "sendPushNotificationsAsync" | "getPushNotificationReceiptsAsync"
>;
