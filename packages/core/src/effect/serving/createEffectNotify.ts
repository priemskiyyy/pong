import type { Context } from "effect";
import { callEngine } from "src/effect/running/callEngine";
import { createEffectHandle } from "src/effect/serving/createEffectHandle";
import type { Base } from "src/effect/types/internal/Base";

type Handles = { [name: string]: ReturnType<typeof createEffectHandle> };

/** What `yield* Notify` gives: a handle for each notification, by feature and name. */
export const createEffectNotify = (
  base: Base,
  services: Context.Context<never>,
) => {
  const features: { [feature: string]: Handles } = {};

  for (const [name, { kind }] of base.app.notifications) {
    const [feature = "", title = ""] = name.split(".");

    const handle = createEffectHandle(
      (use) => callEngine(base, use, services),
      {
        name,
        kind,
      },
    );

    features[feature] = { ...features[feature], [title]: handle };
  }

  return features;
};
