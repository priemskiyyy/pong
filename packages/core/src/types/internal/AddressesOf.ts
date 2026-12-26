import type { AddressOf } from "src/types/internal/AddressOf";

/** Where each channel reaches this person: at one address, or at several, such as the tokens of their phones. `null`, `undefined` and an empty list mean that they have none. */
export type AddressesOf<Channels> = {
  [Name in keyof Channels]?:
    AddressOf<Channels[Name]> | AddressOf<Channels[Name]>[] | null | undefined;
};
