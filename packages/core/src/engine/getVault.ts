import type { AppImplementation } from "src/types/internal/AppImplementation";
import { PongError } from "src/utils/PongError";

/** `serve()` has checked that there is one, if anything needs it. */
export const getVault = ({ plugins }: Pick<AppImplementation, "plugins">) => {
  for (const { unlocks } of plugins) {
    if (unlocks?.type === "secrets") {
      return unlocks.vault;
    }
  }

  throw new PongError({
    code: "INVALID_CONFIGURATION",
    message: "Add secrets() to plugins to use secret()",
  });
};
