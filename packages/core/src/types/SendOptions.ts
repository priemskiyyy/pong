import type { At } from "src/types/At";

/**
 * How to send. `tx` is required, because forgetting the transaction is the most expensive mistake: the message goes out although the order was rolled back.
 *
 * @example
 * ```ts
 * const options: SendOptions<Transaction, "push" | "sms"> = { tx, only: ["sms"] };
 * ```
 */
export type SendOptions<Transaction, Names> = {
  /** Your transaction, or `"none"` if there is none. Rolled back means never sent. */
  tx: Transaction | "none";
  at?: At;
  /** Just these channels, this time. For the same data, a channel is used again if it was never tried or did not work. */
  only?: [Names, ...Names[]];
};
