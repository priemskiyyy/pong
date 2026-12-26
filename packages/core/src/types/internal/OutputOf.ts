import type { EffectSchema } from "src/types/internal/EffectSchema";
import type { StandardSchema } from "src/types/StandardSchema";

export type OutputOf<Schema> =
  Schema extends EffectSchema<infer Value>
    ? Value
    : Schema extends StandardSchema<unknown, infer Output>
      ? Output
      : never;
