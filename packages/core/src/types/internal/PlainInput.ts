import type { Hint } from "src/types/Hint";
import type { EffectSchema } from "src/types/internal/EffectSchema";
import type { InputOf } from "src/types/internal/InputOf";
import type { Plain } from "src/types/internal/Plain";

type Kept<Value, Advice extends string> = [Value] extends [Plain<Value>]
  ? unknown
  : Hint<Advice>;

/** What waits in the database: the input of a schema, or what an Effect Schema makes of it. */
export type PlainInput<Schema> =
  Schema extends EffectSchema<unknown, infer Encoded>
    ? Kept<
        Encoded,
        "This waits in a database, so its encoded form must be plain data. For a date, take Schema.DateFromString"
      >
    : Kept<
        InputOf<Schema>,
        "This waits in a database, so what goes in must be plain data. For a date, take a string and transform it"
      >;
