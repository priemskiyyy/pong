import { openWorkerEngine } from "src/effect/running/openWorkerEngine";
import { waitFor } from "src/effect/running/waitFor";
import type { Base } from "src/effect/types/internal/Base";
import { runOnce } from "src/engine/working/runOnce";

/** Sends what is due now. If somebody interrupts it, it finishes what is on its way and takes nothing new. */
export const runDue = (base: Base) =>
  base.store.outside(
    waitFor(({ services, signal }) =>
      runOnce(openWorkerEngine(base, services), { signal }),
    ),
  );
