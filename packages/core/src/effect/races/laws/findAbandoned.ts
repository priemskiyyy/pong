import type { Snapshot } from "src/effect/races/types/Snapshot";

const PATIENCE = 30_000;

/** Whoever ends, also because somebody interrupts it, waits for what is on its way. */
export const findAbandoned = ({ now, worker, rounds, requests }: Snapshot) => {
  const open = requests.filter(
    ({ answer, at }) => answer === "open" && now - at < PATIENCE,
  );

  if (worker !== "closed" || rounds > 0 || open.length === 0) {
    return [];
  }

  return [`${open.length} requests are open, and nobody waits for them`];
};
