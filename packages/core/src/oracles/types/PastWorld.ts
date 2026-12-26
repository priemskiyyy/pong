import type { HistoryEvent } from "src/oracles/types/HistoryEvent";
import type { Life } from "src/oracles/types/Life";
import type { WorldLog } from "src/oracles/types/WorldLog";

/** One history, seen from its end: what happened, and what everybody got to see of it. */
export type PastWorld = {
  events: HistoryEvent[];
  log: WorldLog;
  lives: Life[];
};
