import { EVERYTHING } from "src/engine/people/EVERYTHING";
import type { Choice } from "src/types/internal/Choice";

/** The big switch of a channel. Nobody has to switch it on. */
export const isOn = (choices: Choice[], channel: string) =>
  !choices.some(
    (one) => one.name === EVERYTHING && one.channel === channel && !one.wanted,
  );
