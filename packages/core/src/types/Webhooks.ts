import type { Confirmation } from "src/types/Confirmation";

/**
 * One function for each channel whose provider calls you back. `id` is the provider's id of the message.
 *
 * @example
 * ```ts
 * await pong.confirm.email({ id }, { status: "delivered" });
 * ```
 */
export type Webhooks<Channels> = {
  [
    Name in keyof Channels as Channels[Name] extends {
      "~pong": { types?: { confirms: "webhook" } | undefined };
    }
      ? Name
      : never
  ]: (
    message: { id: string },
    confirmation: Confirmation,
  ) => Promise<{ status: "recorded" } | { status: "unknown-message" }>;
};
