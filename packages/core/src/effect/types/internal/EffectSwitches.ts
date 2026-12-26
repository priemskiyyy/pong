import type { EffectBroadcast } from "src/effect/types/internal/EffectBroadcast";
import type { EffectPrefer } from "src/effect/types/internal/EffectPrefer";
import type { Definition } from "src/types/internal/Definition";

/** What a notification can do besides being sent, by its kind. */
export type EffectSwitches<
  Described extends Definition,
  Unlocked,
  PeopleServices,
> = Described["kind"] extends "news"
  ? EffectBroadcast<Described, PeopleServices> & EffectPrefer<Described>
  : Described["kind"] extends "activity"
    ? "preferences" extends Unlocked
      ? EffectPrefer<Described>
      : unknown
    : unknown;
