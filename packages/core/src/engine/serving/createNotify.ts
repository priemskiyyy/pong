import { createHandle } from "src/engine/serving/createHandle";
import type { Engine } from "src/types/internal/Engine";

type Handles = { [name: string]: ReturnType<typeof createHandle> };

/** `notify`, with a handle for each notification, by feature and name. */
export const createNotify = (engine: Engine) => {
  const features: { [feature: string]: Handles } = {};

  for (const name of engine.app.notifications.keys()) {
    const [feature = "", title = ""] = name.split(".");

    features[feature] = {
      ...features[feature],
      [title]: createHandle(engine, name),
    };
  }

  return features;
};
