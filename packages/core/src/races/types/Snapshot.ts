import type { ChannelName } from "src/oracles/types/ChannelName";
import type { Job } from "src/races/types/Job";
import type { ProviderRequest } from "src/races/types/ProviderRequest";
import type { ServerName } from "src/races/types/ServerName";

/** Everything that can be seen from outside when nothing moves any more. */
export type Snapshot = {
  isOver: boolean;
  /** Of the app itself. After an error, it can only roll back. */
  transaction: "none" | "open" | "broken";
  /** Those that were committed, and in which round. */
  committed: { number: number; round: number }[];
  jobs: Job[];
  asleep: ServerName[];
  requests: ProviderRequest[];
  /** What `explain()` says. One that was cancelled and sent again has two lives. */
  outcomes: {
    id: string;
    life: number;
    channel: ChannelName;
    outcome: string;
  }[];
};
