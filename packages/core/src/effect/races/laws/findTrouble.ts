import type { Snapshot } from "src/effect/races/types/Snapshot";

/** Nobody hears of an error that is not their own. */
export const findTrouble = ({ troubles }: Snapshot) => troubles;
