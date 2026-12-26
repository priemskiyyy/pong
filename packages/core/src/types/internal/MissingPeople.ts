import type { Definition } from "src/types/internal/Definition";

/** The kind of person that this Pong does not know, or knows with other fields. */
export type MissingPeople<
  Described extends Definition,
  Recipients,
> = Described["who"] extends keyof Recipients
  ? Recipients[Described["who"]] extends Described["read"]
    ? never
    : `people.${Described["who"] & string} returns something else here than where this notification was made`
  : `This Pong has no people.${Described["who"] & string}`;
