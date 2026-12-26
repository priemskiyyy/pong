import type { Confirmation } from "@priemskiyyy/pong";
import type { ExpoPushReceipt } from "expo-server-sdk";

const readReceipt = (receipt: ExpoPushReceipt): Confirmation | null => {
  if (receipt.status === "ok") {
    return null;
  }

  const isGone = receipt.details?.error === "DeviceNotRegistered";

  return { status: isGone ? "address-gone" : "refused" };
};

/** What went wrong. If Apple or Google took a push, Expo never hears whether the phone got it. */
export const readReceipts = (receipts: { [id: string]: ExpoPushReceipt }) =>
  Object.entries(receipts).map(([id, receipt]) => ({
    id,
    confirmation: readReceipt(receipt),
  }));
