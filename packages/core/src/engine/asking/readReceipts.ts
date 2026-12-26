import { isRecord } from "src/engine/values/isRecord";
import type { Confirmation } from "src/types/Confirmation";

const STATUSES = {
  delivered: true,
  "address-gone": true,
  complained: true,
  refused: true,
  unwanted: true,
} satisfies { [Status in Confirmation["status"]]: true };

const isConfirmation = (value: unknown): value is Confirmation | null => {
  if (value === null) {
    return true;
  }

  return (
    isRecord(value) &&
    typeof value.status === "string" &&
    Object.hasOwn(STATUSES, value.status)
  );
};

/** What `check` of a channel answered about the messages that somebody asked about. What is nonsense is reported, and does not stop the others. */
export const readReceipts = (
  channel: string,
  answer: unknown,
  report: (error: unknown) => void,
) => {
  const receipts: unknown[] = Array.isArray(answer) ? answer : [answer];

  return receipts.flatMap((receipt) => {
    if (
      !isRecord(receipt) ||
      typeof receipt.id !== "string" ||
      !isConfirmation(receipt.confirmation)
    ) {
      report(
        new TypeError(
          `check of the channel "${channel}" has to answer { id, confirmation } for each message that it knows`,
        ),
      );

      return [];
    }

    return [{ id: receipt.id, confirmation: receipt.confirmation }];
  });
};
