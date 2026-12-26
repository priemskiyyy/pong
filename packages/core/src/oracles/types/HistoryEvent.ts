import type { ChannelName } from "src/oracles/types/ChannelName";
import type { HistoryStep } from "src/oracles/types/HistoryStep";
import type { Letter } from "src/oracles/types/Letter";

type Kept = Extract<
  HistoryStep,
  {
    type:
      | "switch"
      | "address"
      | "member"
      | "broken"
      | "trouble"
      | "renamed"
      | "pass";
  }
>;

/** Something that happens in the world, with the minute since the start. Nothing is delivered between two of them, except while time passes. */
export type HistoryEvent = { time: number } & (
  | Kept
  | {
      type: "sent";
      letter: Letter;
      title: string;
      /** The minute it was planned for. */
      planned: number | null;
      /** Sent again by hand, on this channel alone. */
      only: ChannelName | null;
    }
  | { type: "seen"; letter: Letter }
  | { type: "cancelled"; letter: Letter }
  | {
      type: "prefer";
      person: Letter["person"];
      /** Nobody can switch off a code. */
      notification: Exclude<Letter["notification"], "code">;
      channel: ChannelName;
      isWanted: boolean;
    }
  | { type: "deleted"; id: string }
  | {
      type: "confirmed";
      letter: Letter;
      channel: ChannelName;
      status: Extract<HistoryStep, { type: "confirmed" }>["status"];
      isOld: boolean;
    }
);
