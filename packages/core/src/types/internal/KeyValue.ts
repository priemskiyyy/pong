/** What makes two messages the same: something with an id, or a plain value. */
export type KeyValue = { id: unknown } | string | number;
