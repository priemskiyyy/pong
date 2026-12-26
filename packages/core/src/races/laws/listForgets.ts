import type { Snapshot } from "src/races/types/Snapshot";

/** Whenever the app forgot Bob, or tried to. Everything that was sent before that is gone, his switches too, and what is sent later is a new beginning. */
export const listForgets = ({ jobs }: Pick<Snapshot, "jobs">) =>
  jobs.filter(({ action }) => action.type === "forget");
