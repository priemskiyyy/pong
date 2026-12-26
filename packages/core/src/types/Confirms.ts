import type { Confirmation } from "src/types/Confirmation";
import type { Duration } from "src/types/Duration";

/**
 * How a provider tells what became of a message: never, with a webhook, or when it is asked after a while. For the last two, `send` has to answer with the `id` that the provider knows the message by. `check` gets the ids of up to a hundred messages at once, and of each phone of theirs. What it leaves out is asked again, less and less often, for a day. `confirmation: null` means that the provider will never say more, so nobody asks again.
 *
 * @example
 * ```ts
 * const confirms: Confirms = { after: "15m", check: getReceipts };
 * ```
 */
export type Confirms =
  | "never"
  | "webhook"
  | {
      after: Duration;
      check: (
        messages: { id: string }[],
      ) => Promise<{ id: string; confirmation: Confirmation | null }[]>;
    };
