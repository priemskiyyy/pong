import type { Hint } from "src/types/Hint";

export type StartsOff<Kinds, Unlocked> = Kinds extends "activity"
  ? "preferences" extends Unlocked
    ? "off"
    : Hint<'Add preferences() to plugins to use default: "off"'>
  : Hint<'Only kind: "activity" can be off by default'>;
