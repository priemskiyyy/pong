import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Vault } from "src/types/internal/Vault";

const OPEN: Vault = {
  seal: async (plain) => plain,
  open: async (sealed) => sealed,
};

/** An example holds no secret of anybody, so nobody has to ask the real vault about it. */
export const openVault = (app: AppImplementation): AppImplementation => ({
  ...app,
  plugins: app.plugins.map((plugin) => {
    if (plugin.unlocks?.type !== "secrets") {
      return plugin;
    }

    return { ...plugin, unlocks: { type: "secrets", vault: OPEN } };
  }),
});
