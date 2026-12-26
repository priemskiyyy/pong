/**
 * What `sql.begin()` of postgres.js gives. This is what `tx` takes. `sql` itself is refused, because it may run every statement on another connection.
 *
 * @example
 * ```ts
 * await sql.begin((tx: PostgresJsTransaction) => notify.chat.newMessage(message, { tx }));
 * ```
 */
export type PostgresJsTransaction = {
  unsafe(text: string, values?: (string | null)[]): PromiseLike<unknown[]>;
  savepoint: unknown;
};
