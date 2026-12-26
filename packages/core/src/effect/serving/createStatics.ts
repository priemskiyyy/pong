import type { Context } from "effect";
import { Effect, Layer } from "effect";
import { callEngine } from "src/effect/running/callEngine";
import { createBase } from "src/effect/running/createBase";
import { openWorkerEngine } from "src/effect/running/openWorkerEngine";
import { toFailure } from "src/effect/running/toFailure";
import { createEffectNotify } from "src/effect/serving/createEffectNotify";
import { createEffectPerson } from "src/effect/serving/createEffectPerson";
import { createWorkerLayer } from "src/effect/serving/createWorkerLayer";
import { runDue } from "src/effect/serving/runDue";
import type { EffectStore } from "src/effect/types/EffectStore";
import type { Base } from "src/effect/types/internal/Base";
import type { Call } from "src/effect/types/internal/Call";
import type { Outline } from "src/effect/types/internal/Outline";
import type { PongFailure } from "src/effect/utils/PongFailure";
import { PongStore } from "src/effect/utils/PongStore";
import { createRespond } from "src/engine/answering/createRespond";
import { unsubscribe } from "src/engine/person/unsubscribe";
import { createServed } from "src/engine/serving/createServed";
import { confirm } from "src/engine/settling/confirm";
import { createWorker } from "src/engine/working/createWorker";
import type { Confirmation } from "src/types/Confirmation";

/** Everything next to `notify`, on the class itself. */
export const createStatics = <Self>(
  tag: Context.Key<Self, ReturnType<typeof createEffectNotify>>,
  outline: Outline,
) => {
  const bases = new WeakMap<EffectStore, Base>();

  const getBase = (store: EffectStore): Effect.Effect<Base, PongFailure> => {
    try {
      const base = bases.get(store) ?? createBase(outline, store);

      bases.set(store, base);

      return Effect.succeed(base);
    } catch (error) {
      return toFailure(error);
    }
  };

  // The layer and the worker have the same one, or `development()` would show only half of it.
  const base = Effect.flatMap(PongStore, getBase);

  const call: Call<PongStore> = (use) =>
    Effect.flatMap(base, (base) => callEngine(base, use));

  const served = Effect.flatMap(base, (base) =>
    base.store.outside(
      Effect.contextWith((services: Context.Context<never>) => {
        const engine = openWorkerEngine(base, services);
        const { settle, listen } = engine.app;

        return Effect.succeed(
          createServed(
            engine,
            { ...base.app, settle, listen },
            createWorker(engine, base.rehearsal?.start),
          ),
        );
      }),
    ),
  );

  return {
    layer: Layer.effect(
      tag,
      Effect.flatMap(base, (base) =>
        base.store.outside(
          Effect.contextWith((services: Context.Context<never>) =>
            Effect.succeed(createEffectNotify(base, services)),
          ),
        ),
      ),
    ),
    worker: createWorkerLayer(base),
    runWorker: Effect.flatMap(base, runDue),
    confirm: Object.fromEntries(
      Object.keys(outline.setup.channels).map((channel) => [
        channel,
        (message: { id: string }, confirmation: Confirmation) =>
          call((engine) => confirm(engine, channel, message, confirmation)),
      ]),
    ),
    person: createEffectPerson(call),
    respond: (request: Request, options: { as: object }) =>
      call((engine, signal) =>
        createRespond(engine)(new Request(request, { signal }), options),
      ),
    unsubscribe: (token: string) =>
      call((engine) => unsubscribe(engine, token)),
    served,
  };
};
