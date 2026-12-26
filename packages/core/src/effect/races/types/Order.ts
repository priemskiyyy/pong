import type { Queued } from "src/types/Queued";

/** A transaction of the app, and what its send answered. */
export type Order = {
  id: string;
  isForgotten: boolean;
  state: "open" | "committed" | "rolled back";
  answer: Queued["status"] | "nothing";
};
