/** What is known of something that the server has. */
export type Copied<Value> =
  | { status: "loading" }
  | { status: "failed"; error: Error }
  | { status: "ready"; value: Value };
