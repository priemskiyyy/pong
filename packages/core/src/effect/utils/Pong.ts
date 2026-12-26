import { createEffectDefine } from "src/effect/serving/createEffectDefine";
import { createService } from "src/effect/serving/createService";
import type { AddressedEffects } from "src/effect/types/internal/AddressedEffects";
import type { EffectService } from "src/effect/types/internal/EffectService";
import type { EffectTree } from "src/effect/types/internal/EffectTree";
import type { Outline } from "src/effect/types/internal/Outline";
import type { PeopleEffects } from "src/effect/types/internal/PeopleEffects";
import type { PluginNeeds } from "src/effect/types/internal/PluginNeeds";
import type { PromisedPeople } from "src/effect/types/internal/PromisedPeople";
import type { Channel } from "src/types/Channel";
import type { Fits } from "src/types/internal/Fits";
import type { Mode } from "src/types/internal/Mode";
import type { NamesOf } from "src/types/internal/NamesOf";
import type { PluginNameOf } from "src/types/internal/PluginNameOf";
import type { UnlockedBy } from "src/types/internal/UnlockedBy";
import type { Plugin } from "src/types/Plugin";
import type { Recipient } from "src/types/Recipient";
import type { Unlock } from "src/types/Unlock";

/**
 * The same words as in the core, but functions may answer with an Effect, and what they need shows up in the type of the worker. The store comes from a layer.
 *
 * @example
 * ```ts
 * const pong = new Pong({ channels: { email }, people: { user: readUsers }, plugins: [], mode: "live" });
 *
 * export class Notify extends pong.Service<Notify>()("Notify", { chat: { newMessage } }) {}
 * ```
 */
export class Pong<
  Channels extends { [name: string]: Channel },
  Recipients extends PeopleEffects,
  const Plugins extends Plugin<string, Unlock, Recipient<Recipients>>[],
> {
  #setup: Outline["setup"];

  constructor(options: {
    channels: Channels;
    /** Reads people by their ids, right before sending. Who is not found gets nothing. */
    people: Recipients & AddressedEffects<Recipients, Channels>;
    plugins: Plugins;
    /** Do real people get it? Everybody, only these, or nobody. */
    mode: Mode<PromisedPeople<Recipients>>;
  }) {
    this.#setup = options;
  }

  /** Describes a notification. */
  notification = createEffectDefine<
    Channels,
    Recipients,
    UnlockedBy<Plugins[number]>
  >();

  /** `class Notify extends pong.Service<Notify>()("Notify", { chat }) {}` is `serve()` as a service. Nothing can be sent that is not listed here. Names are stored: if you rename one, say so, and waiting messages and preferences come along. */
  Service =
    <Self>() =>
    <const Id extends string, Features extends EffectTree>(
      id: Id,
      features: Features &
        Fits<
          Features,
          Channels,
          PromisedPeople<Recipients>,
          UnlockedBy<Plugins[number]>
        >,
      { renamed }: { renamed: { [old: string]: NamesOf<Features> } } = {
        renamed: {},
      },
    ): EffectService<
      Self,
      Id,
      Features,
      Channels,
      Recipients,
      PluginNameOf<Plugins[number]>,
      UnlockedBy<Plugins[number]>,
      PluginNeeds<Plugins[number]>
    > =>
      createService(id, { setup: this.#setup, features, renamed });
}
