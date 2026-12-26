import type { ExpoPushTicket } from "expo-server-sdk";
import type { PushAnswer } from "src/types/internal/PushAnswer";

const REFUSED: PushAnswer = { status: "rejected", reason: "refused" };

/** Always the same error for the same reason, so that somebody hears it once for a whole batch. */
const waitFor = (reason: string): [string, PushAnswer] => [
  reason,
  { status: "busy", because: new Error(`Expo: ${reason}`) },
];

/** A ticket with an error has no id: Expo did not take this push, so it may come again. The last one is about the keys of the app and not about this push, so that waits instead of being lost. */
const ANSWERS = new Map<string | undefined, PushAnswer>([
  ["DeviceNotRegistered", { status: "rejected", reason: "address-gone" }],
  ["MessageRateExceeded", { status: "busy" }],
  waitFor("ExpoError"),
  waitFor("ProviderError"),
  waitFor("InvalidCredentials"),
]);

/** The SDK makes sure that every push gets a ticket. */
export const readTicket = (ticket: ExpoPushTicket | undefined): PushAnswer => {
  if (ticket?.status === "ok") {
    return { status: "submitted", id: ticket.id };
  }

  return ANSWERS.get(ticket?.details?.error) ?? REFUSED;
};
