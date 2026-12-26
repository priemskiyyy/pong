import type { PongEvent } from "src/types/PongEvent";

/** What the engines of one app share about who hears their events. */
export type Watching = {
  /** What the plugins still do with what they heard. */
  running: Set<Promise<unknown>>;
  /** What comes with Pong. */
  listeners: ((event: PongEvent) => void)[];
};
