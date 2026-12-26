/** What a schema said about a value. */
export type Parsed =
  { status: "valid"; value: unknown } | { status: "invalid"; message: string };
