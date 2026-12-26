import type { Action } from "src/races/types/Action";

/** Something that a server does for somebody. */
export type Job = {
  /** What was begun in the same round happened at the same time. */
  round: number;
  /** The round in which it ended. */
  end: number | null;
  action: Action;
  state: "running" | "done" | "threw" | "dead";
  answer: string | null;
  /** The number of the app's own transaction, if it is in one. */
  transaction: number | null;
  /** How many requests there were when everything was quiet after it. */
  after: number | null;
};
