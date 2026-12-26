import type { ChannelName } from "src/oracles/types/ChannelName";
import type { Answered } from "src/races/types/Answered";
import type { Told } from "src/races/types/Told";

/** What a provider got about one delivery, and what became of it. */
export type ProviderRequest = {
  number: number;
  /** The server that asked. */
  owner: string;
  channel: ChannelName;
  /** In a batch: the key of the batch, and the place in it. */
  key: string;
  ids: string[];
  /** All that went out in the same request, in their order, or `null` if it went alone. */
  batch: { key: string; ids: string[] } | null;
  /** In minutes since the start. */
  time: number;
  expires: number;
  isTaken: boolean;
  /** `orphan`: the server that asked is dead, so nobody hears the answer. */
  answer: "open" | "orphan" | Answered;
  /** Why it said no: Bob wanted no more of it before. */
  isUnwanted: boolean;
  /** `late`: somebody else may have taken over before the answer was written down. `perhaps`: the server died around that time. */
  heard: "in time" | "late" | "perhaps";
  told: { status: Told; isKnown: boolean }[];
};
