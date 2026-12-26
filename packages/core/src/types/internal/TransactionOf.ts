export type TransactionOf<App> = App extends {
  "~pong": { types?: { transaction: infer Transaction } | undefined };
}
  ? Transaction
  : never;
