import type { AddressOf } from "src/types/internal/AddressOf";
import type { Recipient } from "src/types/Recipient";

/**
 * An address that its provider does not know any more, such as the token of a phone without the app. `gone`, next to `addresses` in `people`, hears of each of them, so that the app can delete it.
 *
 * @example
 * ```ts
 * const gone = async ({ channel, address }: DeadAddress<typeof channels>) => {
 *   if (channel === "push") {
 *     await db.tokens.delete(address.token);
 *   }
 * };
 * ```
 */
export type DeadAddress<Channels> = {
  [Name in keyof Channels & string]: {
    to: Recipient;
    channel: Name;
    address: AddressOf<Channels[Name]>;
  };
}[keyof Channels & string];
