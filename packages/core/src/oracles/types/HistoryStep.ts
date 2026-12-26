import type { ChannelName } from "src/oracles/types/ChannelName";
import type { PersonName } from "src/oracles/types/PersonName";
import type { ProviderTrouble } from "src/oracles/types/ProviderTrouble";

/** One step as it is generated. `resolveHistory()` turns it into something that can happen at that point. A `pick` chooses among the candidates, the newest first. */
export type HistoryStep =
  | { type: "chat"; person: PersonName; id: string }
  | { type: "code"; person: PersonName; id: string }
  | { type: "digest"; person: PersonName; id: string }
  | {
      type: "reminder";
      person: PersonName;
      id: string;
      title: string;
      wait: number;
    }
  | { type: "by hand"; pick: number; channel: number }
  | { type: "seen"; pick: number }
  | { type: "cancelled"; pick: number }
  | {
      type: "prefer";
      person: PersonName;
      notification: "chat" | "digest" | "reminder";
      channel: number;
      isWanted: boolean;
    }
  | {
      type: "switch";
      person: PersonName;
      channel: ChannelName;
      isOn: boolean;
    }
  | {
      type: "address";
      person: PersonName;
      channel: ChannelName;
      address: string | null;
    }
  | { type: "deleted"; pick: number }
  | { type: "member"; person: PersonName; room: string; isMember: boolean }
  | { type: "broken"; isBroken: boolean }
  | { type: "trouble"; channel: ChannelName; trouble: ProviderTrouble }
  | {
      type: "confirmed";
      pick: number;
      channel: number;
      status:
        "delivered" | "address-gone" | "refused" | "unwanted" | "complained";
      /** About the first request that the provider took for it, and not about the last one. */
      isOld: boolean;
    }
  | { type: "renamed" }
  | { type: "pass"; minutes: number };
