import type { EffectSchema } from "src/types/internal/EffectSchema";
import type { StandardSchema } from "src/types/StandardSchema";

export type InputOf<Schema> =
  Schema extends EffectSchema<infer Value>
    ? Value
    : Schema extends StandardSchema<infer Input, unknown>
      ? Input
      : never;
