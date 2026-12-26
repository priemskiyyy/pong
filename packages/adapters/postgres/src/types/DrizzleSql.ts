/**
 * What Pong uses of `sql` from `drizzle-orm`.
 *
 * @example
 * ```ts
 * import { sql } from "drizzle-orm";
 *
 * const tag: DrizzleSql<SQL> = sql;
 * ```
 */
export type DrizzleSql<Statement> = (
  strings: TemplateStringsArray,
  ...values: unknown[]
) => Statement;
