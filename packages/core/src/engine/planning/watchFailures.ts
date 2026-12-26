import type { AppImplementation } from "src/types/internal/AppImplementation";

type Plugin = AppImplementation["plugins"][number];

/** Whoever reads that a plan failed wants to know which plugin it was. */
export const watchFailures = (
  { settle }: Pick<AppImplementation, "settle">,
  { before, ...plugin }: Plugin,
  blame: (plugin: string, error: unknown) => void,
): Plugin => {
  if (before === null) {
    return { ...plugin, before };
  }

  return {
    ...plugin,
    before: async (moment) => {
      try {
        return await settle(before(moment));
      } catch (error) {
        blame(plugin.name, error);

        throw error;
      }
    },
  };
};
