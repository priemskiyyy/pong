import type { Broadcast } from "src/types/internal/Broadcast";
import type { Definition } from "src/types/internal/Definition";
import type { Prefer } from "src/types/internal/Prefer";

/** What a notification can do besides being sent, by its kind. */
export type Switches<
  Described extends Definition,
  Unlocked,
> = Described["kind"] extends "news"
  ? Broadcast<Described> & Prefer<Described>
  : Described["kind"] extends "activity"
    ? "preferences" extends Unlocked
      ? Prefer<Described>
      : unknown
    : unknown;
