import { findAbandoned } from "src/effect/races/laws/findAbandoned";
import { findHalf } from "src/effect/races/laws/findHalf";
import { findLost } from "src/effect/races/laws/findLost";
import { findTrouble } from "src/effect/races/laws/findTrouble";
import { findTwice } from "src/effect/races/laws/findTwice";
import { findUnsent } from "src/effect/races/laws/findUnsent";
import type { Snapshot } from "src/effect/races/types/Snapshot";

/** Each of them lists what is wrong. The names are what a failure is called. */
export const LAWS: [name: string, find: (snapshot: Snapshot) => string[]][] = [
  ["rolled-back-is-never-sent", findUnsent],
  ["nobody-gets-it-twice", findTwice],
  ["all-of-it-or-nothing", findHalf],
  ["nothing-is-lost", findLost],
  ["nobody-leaves-too-early", findAbandoned],
  ["nobody-gets-an-error", findTrouble],
];
