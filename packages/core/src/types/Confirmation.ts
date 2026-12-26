/**
 * What a provider says later about a message it took. `complained`: it arrived, and they want no more of it. `unwanted`: it did not arrive, because they wanted no more of it before.
 *
 * @example
 * ```ts
 * await pong.confirm.email({ id }, { status: "delivered" });
 * ```
 */
export type Confirmation =
  | { status: "delivered" }
  | { status: "address-gone" }
  | { status: "complained" }
  | { status: "refused" }
  | { status: "unwanted" };
