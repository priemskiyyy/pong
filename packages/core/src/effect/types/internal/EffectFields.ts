import type { Entity } from "src/types/Entity";
import type { EffectSchema } from "src/types/internal/EffectSchema";
import type { Secret } from "src/types/Secret";
import type { StandardSchema } from "src/types/StandardSchema";

export type EffectFields = {
  [field: string]: EffectSchema | StandardSchema | Entity | Secret;
};
