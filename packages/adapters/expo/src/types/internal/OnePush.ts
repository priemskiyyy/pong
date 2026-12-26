import type { ExpoPushMessage } from "expo-server-sdk";

/** A push for one phone, as the SDK takes it. */
export type OnePush = ExpoPushMessage & { to: string };
