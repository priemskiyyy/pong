import type { Reachable } from "src/types/internal/Reachable";
import type { Values } from "src/types/internal/Values";

/** A person as `people` returned them, with everything that `content` may read. */
export type PersonRecord = Values & Reachable & { addresses: Values };
