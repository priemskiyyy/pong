import { refuse } from "src/engine/setup/refuse";
import type { ChannelImplementation } from "src/types/internal/ChannelImplementation";
import type { OpenChannelOptions } from "src/types/internal/OpenChannelOptions";

/** Without one, every message goes alone. */
export const readBatch = (
  batch: OpenChannelOptions["batch"],
): ChannelImplementation["batch"] => {
  if (batch === undefined) {
    return null;
  }

  if (!Number.isInteger(batch.max) || batch.max < 1) {
    refuse(
      `A batch of ${batch.max} makes no sense. Write a whole number, at least 1`,
    );
  }

  return { ...batch, fits: batch.fits ?? null };
};
