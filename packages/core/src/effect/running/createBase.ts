import { Context } from "effect";
import { openStore } from "src/effect/running/openStore";
import type { Caller } from "src/effect/types/Caller";
import type { EffectStore } from "src/effect/types/EffectStore";
import type { Base } from "src/effect/types/internal/Base";
import type { Outline } from "src/effect/types/internal/Outline";
import { readApp } from "src/engine/setup/readApp";
import { readSetup } from "src/engine/setup/readSetup";

/** Nobody asks the database yet. */
const nobody: Caller = {
  run: () => Promise.reject(new Error("There is no call yet")),
  services: Context.empty(),
};

/** Checks the whole app, now that its store is known. */
export const createBase = (
  { setup, features, renamed }: Outline,
  store: EffectStore,
): Base => {
  const inside = openStore(store, nobody);

  const app = readApp(
    readSetup({ ...setup, store: { "~pong": inside } }),
    features,
    renamed,
  );

  return {
    app,
    store,
    rehearsal: app.development?.["~pong"].rehearse(app) ?? null,
    watching: { running: new Set(), listeners: [] },
  };
};
