import { createEngine } from "src/engine/createEngine";
import { createEnvironment } from "src/engine/createEnvironment";
import { createServed } from "src/engine/serving/createServed";
import { createWebhooks } from "src/engine/serving/createWebhooks";
import { createDefine } from "src/engine/setup/createDefine";
import { readApp } from "src/engine/setup/readApp";
import { readSetup } from "src/engine/setup/readSetup";
import { refuse } from "src/engine/setup/refuse";
import { refuseEffects } from "src/engine/setup/refuseEffects";
import { createWorker } from "src/engine/working/createWorker";
import type { Channel } from "src/types/Channel";
import type { Engine } from "src/types/internal/Engine";
import type { Fits } from "src/types/internal/Fits";
import type { NamesOf } from "src/types/internal/NamesOf";
import type { PeopleSource } from "src/types/internal/PeopleSource";
import type { PluginNameOf } from "src/types/internal/PluginNameOf";
import type { Tree } from "src/types/internal/Tree";
import type { UnlockedBy } from "src/types/internal/UnlockedBy";
import type { WithoutEffects } from "src/types/internal/WithoutEffects";
import type { Plugin } from "src/types/Plugin";
import type { PongOptions } from "src/types/PongOptions";
import type { Recipient } from "src/types/Recipient";
import type { Served } from "src/types/Served";
import type { Unlock } from "src/types/Unlock";
import type { Webhooks } from "src/types/Webhooks";

/**
 * The setup, once for the whole app: where messages wait, how they go out, who the people are, and what may stop a message.
 *
 * @example
 * ```ts
 * export const pong = new Pong({
 *   store: memory(),
 *   channels: { email },
 *   people: { user: readUsers },
 *   plugins: [preferences()],
 *   mode: development(),
 * });
 * export const { notification } = pong;
 * ```
 */
export class Pong<
  Channels extends { [name: string]: Channel },
  Recipients extends PeopleSource,
  Transaction,
  const Plugins extends Plugin<string, Unlock, Recipient<Recipients>>[],
> {
  #setup;
  #engine: Engine | null = null;

  /** What a provider tells us later. */
  confirm: Webhooks<Channels>;

  constructor(
    options: PongOptions<Channels, Recipients, Transaction, Plugins>,
  ) {
    refuseEffects(options.plugins);
    this.#setup = readSetup(options);

    this.confirm = createWebhooks(
      this.#setup.channels.keys(),
      () =>
        this.#engine ?? refuse("Call serve() before the first webhook arrives"),
    );
  }

  /** Describes a notification. */
  notification = createDefine<
    Channels,
    Recipients,
    UnlockedBy<Plugins[number]>
  >();

  /** Nothing can be sent that is not listed here. Names are stored: if you rename one, say so, and waiting messages and preferences come along. */
  serve = <Features extends Tree>(
    features: Features &
      Fits<Features, Channels, Recipients, UnlockedBy<Plugins[number]>> & {
        [Feature in keyof Features]: WithoutEffects<Features[Feature]>;
      },
    { renamed }: { renamed: { [old: string]: NamesOf<Features> } } = {
      renamed: {},
    },
  ): Served<
    Features,
    Channels,
    Recipients,
    Transaction,
    PluginNameOf<Plugins[number]>,
    UnlockedBy<Plugins[number]>
  > => {
    const app = readApp(this.#setup, features, renamed);
    const rehearsal = app.development?.["~pong"].rehearse(app);

    const engine = createEngine({
      app: rehearsal?.app ?? app,
      store: this.#setup.store,
      environment: createEnvironment(rehearsal?.now),
      witness: rehearsal?.witness ?? null,
    });

    this.#engine = engine;

    return createServed(engine, app, createWorker(engine, rehearsal?.start));
  };
}
