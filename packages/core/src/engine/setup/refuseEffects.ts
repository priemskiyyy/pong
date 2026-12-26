import { refuse } from "src/engine/setup/refuse";
import type { AnyPlugin } from "src/types/internal/AnyPlugin";

/** The types say so already. Without them, a plugin of the Effect entry would do nothing in a Pong of the core, and nobody would hear of it. */
export const refuseEffects = (plugins: AnyPlugin[]) => {
  const lost = plugins.find((plugin) => "~needs" in plugin);

  if (lost !== undefined) {
    refuse(
      `The plugin "${lost["~pong"].name}" answers with an Effect. Take Pong from @priemskiyyy/pong/effect`,
    );
  }
};
