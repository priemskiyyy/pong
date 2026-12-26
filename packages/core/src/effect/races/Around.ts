import { Context } from "effect";
import type { MemoryTransaction } from "src/store/MemoryTransaction";

/** The transaction that a fiber is in, as every SqlClient has it. */
export const Around = Context.Reference<MemoryTransaction | null>(
  "races/Around",
  { defaultValue: () => null },
);
