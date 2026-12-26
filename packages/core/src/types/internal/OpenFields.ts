import type { Secret } from "src/types/Secret";

/** The fields that are no secret, also not sometimes. With `as`, they keep the order in which somebody wrote them. */
export type OpenFields<Data> = {
  -readonly [
    Name in keyof Data as [Extract<Data[Name], Secret>] extends [never]
      ? Name
      : never
  ]: Data[Name];
};
