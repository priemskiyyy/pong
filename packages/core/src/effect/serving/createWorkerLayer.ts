import { Effect, Layer } from "effect";
import { openWorkerEngine } from "src/effect/running/openWorkerEngine";
import { toFailure } from "src/effect/running/toFailure";
import { waitFor } from "src/effect/running/waitFor";
import type { Base } from "src/effect/types/internal/Base";
import type { PongFailure } from "src/effect/utils/PongFailure";
import type { PongStore } from "src/effect/utils/PongStore";
import { createWorker } from "src/engine/working/createWorker";

const start = (base: Base) =>
  waitFor(async ({ services }) =>
    createWorker(
      openWorkerEngine(base, services),
      base.rehearsal?.start,
    ).start(),
  ).pipe(
    Effect.flatMap((started) => {
      if (started.status === "failed") {
        return toFailure(started.error);
      }

      return Effect.succeed(started);
    }),
  );

/** Delivers until its scope closes, and then finishes what is on its way. */
export const createWorkerLayer = (
  base: Effect.Effect<Base, PongFailure, PongStore>,
) =>
  Layer.effectDiscard(
    Effect.flatMap(base, (base) =>
      base.store.outside(
        Effect.acquireRelease(start(base), ({ stop }) => Effect.promise(stop)),
      ),
    ),
  );
