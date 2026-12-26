/** Runs one statement that answers with one column of JSON, called `row`, and reads it. A value is always a text: the statement says what it is. */
export type Query = (
  statement: string,
  values?: (string | null)[],
) => Promise<unknown[]>;
