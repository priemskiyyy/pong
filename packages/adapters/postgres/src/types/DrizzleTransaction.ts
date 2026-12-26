/**
 * What `db.transaction()` of Drizzle gives. This is what `tx` takes. `db` itself is refused, because it is no transaction.
 *
 * @example
 * ```ts
 * await db.transaction((tx) => notify.chat.newMessage(message, { tx }));
 * ```
 */
export type DrizzleTransaction<Statement> = {
  execute(statement: Statement): PromiseLike<unknown>;
  rollback(): never;
};
