import type { Outcome } from "src/types/Outcome";

/**
 * One message with the history of each channel. The last entry is how it stands now.
 *
 * @example
 * ```ts
 * const outcome = explained.channels.push.at(-1)?.outcome;
 * ```
 */
export type Explained<
  Names extends PropertyKey,
  PluginName extends string = never,
> = {
  id: string;
  sent: Date;
  channels: { [Name in Names]: { at: Date; outcome: Outcome<PluginName> }[] };
};
