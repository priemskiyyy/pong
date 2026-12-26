import type { Hint } from "src/types/Hint";

type Single<Address> = Address extends unknown[]
  ? Hint<"The address of a channel is one of them, not a list. people may return a list of them for each person">
  : Address;

/** What a channel understands as one address. */
export type AddressOf<Channel> = Channel extends {
  "~pong": { types?: { address: infer Address } | undefined };
}
  ? Single<Address>
  : never;
