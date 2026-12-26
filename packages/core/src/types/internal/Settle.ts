/** Waits for an answer of the app: a value, a promise, or an Effect. Only the Effect entry knows the last one. */
export type Settle = (answer: unknown) => unknown;
