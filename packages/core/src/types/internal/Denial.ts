/** A no of `@priemskiyyy/grant`, by its shape. */
export type Denial =
  | { status: "no"; because: "role"; needs: string[] }
  | { status: "no"; because: "row" }
  | { status: "no"; because: "never"; rule: string }
  | { status: "no"; because: "field"; fields: string[] };
