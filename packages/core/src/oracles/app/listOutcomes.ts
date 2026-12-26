import { describeOutcome } from "src/oracles/app/describeOutcome";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { Outcome } from "src/types/Outcome";

const CHANNELS: ChannelName[] = ["push", "email", "sms"];

type Found = {
  channels: { [Channel in ChannelName]?: { outcome: Outcome<string> }[] };
}[];

/** What `explain()` says last about each channel. One that was sent again has several lives. */
export const listOutcomes = (found: Found) =>
  found.flatMap(({ channels }, index) =>
    CHANNELS.flatMap((channel) => {
      const history = channels[channel];

      if (history === undefined) {
        return [];
      }

      const outcome = describeOutcome(history.at(-1)?.outcome);

      return [{ life: index + 1, channel, outcome }];
    }),
  );
