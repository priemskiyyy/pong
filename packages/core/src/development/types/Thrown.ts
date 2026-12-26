import type { Witness } from "src/types/internal/Witness";

/** Your own code threw, or a provider seemed to. */
export type Thrown = Parameters<Witness["handleThrow"]>[0];
