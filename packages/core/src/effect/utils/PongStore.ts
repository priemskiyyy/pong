import { Context, Layer } from "effect";
import type { EffectStore } from "src/effect/types/EffectStore";
import { memory } from "src/utils/memory";

/**
 * Where the queue lives, for example `PongSql.layer()` of `@priemskiyyy/pong-postgres/effect` on top of your SqlClient.
 *
 * @example
 * ```ts
 * const NotifyLive = Notify.layer.pipe(Layer.provide(PongStore.memory));
 * ```
 */
export class PongStore extends Context.Service<PongStore, EffectStore>()(
  "@priemskiyyy/pong/PongStore",
) {
  /** Forgets everything when the process ends, and knows no transactions. For tests, development and a first look. */
  static memory = Layer.sync(PongStore, (): EffectStore => {
    const store = memory();

    return { open: () => store, outside: (effect) => effect };
  });
}
