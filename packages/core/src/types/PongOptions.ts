import type { Channel } from "src/types/Channel";
import type { Addressed } from "src/types/internal/Addressed";
import type { Mode } from "src/types/internal/Mode";
import type { PeopleSource } from "src/types/internal/PeopleSource";
import type { WithoutEffects } from "src/types/internal/WithoutEffects";
import type { Plugin } from "src/types/Plugin";
import type { Recipient } from "src/types/Recipient";
import type { Store } from "src/types/Store";
import type { Unlock } from "src/types/Unlock";

/**
 * The setup of a Pong, once for the whole app.
 *
 * @example
 * ```ts
 * const pong = new Pong({ store: memory(), channels, people, plugins: [], mode: development() });
 * ```
 */
export type PongOptions<
  Channels extends { [name: string]: Channel },
  Recipients extends PeopleSource,
  Transaction,
  Plugins extends Plugin<string, Unlock, Recipient<Recipients>>[],
> = {
  store: Store<Transaction>;
  channels: Channels;
  /** Reads people by their ids, right before sending. Who is not returned gets nothing. */
  people: Recipients & Addressed<Recipients, Channels>;
  plugins: Plugins & WithoutEffects<Plugins>;
  /** Do real people get it? Everybody, only these, or nobody. */
  mode: Mode<Recipients>;
};
