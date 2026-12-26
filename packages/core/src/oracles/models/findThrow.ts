import { violation } from "@tanstack/oracles";
import type { Observation } from "@tanstack/oracles";

/** Whatever a provider or the code of the app does, `notify` and the worker themselves never throw. */
export const findThrow = (trace: Iterable<Observation>) => {
  const [first] = [...trace].flatMap(({ checkpoint, value }) => {
    if (checkpoint !== "threw") {
      return [];
    }

    return [`${value}`];
  });

  if (first === undefined) {
    return undefined;
  }

  return violation("threw", first, "Pong itself never throws");
};
