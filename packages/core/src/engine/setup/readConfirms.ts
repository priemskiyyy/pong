import { refuse } from "src/engine/setup/refuse";
import { readDuration } from "src/engine/time/readDuration";
import type { Confirms } from "src/types/Confirms";
import type { ChannelImplementation } from "src/types/internal/ChannelImplementation";

export const readConfirms = (
  confirms: Confirms,
): ChannelImplementation["confirms"] => {
  if (typeof confirms !== "object") {
    return confirms;
  }

  const after = readDuration(confirms.after);

  if (after === 0) {
    return refuse(
      'A provider that can be asked at once makes no sense. Write how long it needs, for example after: "15m"',
    );
  }

  return { after, check: confirms.check };
};
