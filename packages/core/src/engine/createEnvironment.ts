import type { Environment } from "src/types/internal/Environment";

const PATIENCE = 30_000;
const BOARDING = 1_000;

/** The real clock, unless somebody brings another one, and ids that nobody can guess. */
export const createEnvironment = (now = () => Date.now()): Environment => ({
  now,
  ids: { create: () => crypto.randomUUID() },
  patience: PATIENCE,
  boarding: BOARDING,
});
