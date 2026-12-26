import type { Observation } from "@tanstack/oracles";
import { listLives } from "src/oracles/models/listLives";
import { readLog } from "src/oracles/models/readLog";
import type { HistoryEvent } from "src/oracles/types/HistoryEvent";
import type { PastWorld } from "src/oracles/types/PastWorld";

/** The whole history at once, for a model that never plays it back. */
export const readPast = (
  events: HistoryEvent[],
  trace: Iterable<Observation>,
): PastWorld => ({ events, log: readLog(trace), lives: listLives(events) });
