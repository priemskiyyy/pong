import type { Tracing } from "src/types/internal/Tracing";

/** One request to a provider. */
export type Followed = Parameters<Tracing["follow"]>[0];
