import type { Snapshot } from "src/races/types/Snapshot";

/** Nobody waits for ever. */
export const findStuck = ({ jobs, isOver }: Snapshot) =>
  jobs.flatMap(({ action, state }) => {
    if (!isOver || state !== "running") {
      return [];
    }

    return [`"${action.type}" never ended`];
  });
