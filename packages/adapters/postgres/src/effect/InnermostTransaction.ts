import { Context } from "effect";

/** Where Effect keeps which client the innermost transaction belongs to. It does not export it, so this finds it by its name, and clients.test.ts notices when that changes. */
export const InnermostTransaction = Context.Reference<
  Context.Key<unknown, unknown> | undefined
>("effect/sql/CurrentTransactionService", { defaultValue: () => undefined });
