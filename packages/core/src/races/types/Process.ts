import type { Nap } from "src/races/app/Nap";
import type { startServer } from "src/races/app/startServer";
import type { Job } from "src/races/types/Job";

/** A server that can fall asleep or die in the middle of anything. */
export type Process = {
  name: string;
  world: ReturnType<typeof startServer>;
  /** What it does right now, or did last. */
  job: Job | null;
  nap: Nap;
  kill: () => void;
};
