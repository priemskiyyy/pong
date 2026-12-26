import type { Effect } from "effect";
import type { DeadAddress } from "src/types/DeadAddress";
import type { AddressesOf } from "src/types/internal/AddressesOf";
import type { NamedId } from "src/types/internal/NamedId";

/** Every address that `people` finds has to be one its channel understands, and `gone` has to understand all of them. */
type Reached<Channels> = {
  addresses: AddressesOf<Channels>;
  gone?: (dead: DeadAddress<Channels>) => unknown;
};

export type AddressedEffects<Recipients, Channels> = {
  [Recipient in keyof Recipients]: NamedId<Recipients[Recipient]> &
    ((
      ...args: never[]
    ) => Effect.Effect<Reached<Channels>[], unknown, unknown>);
};
