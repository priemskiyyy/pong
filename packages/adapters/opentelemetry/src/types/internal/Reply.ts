import type { Tracing } from "src/types/internal/Tracing";

/** What came of a request for one of its deliveries. */
export type Reply = Awaited<
  ReturnType<Parameters<Tracing["follow"]>[1]>
>[number];
