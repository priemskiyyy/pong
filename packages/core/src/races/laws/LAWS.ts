import { findCrashes } from "src/races/laws/findCrashes";
import { findDoubled } from "src/races/laws/findDoubled";
import { findIgnored } from "src/races/laws/findIgnored";
import { findLies } from "src/races/laws/findLies";
import { findLost } from "src/races/laws/findLost";
import { findNeedless } from "src/races/laws/findNeedless";
import { findReusedKeys } from "src/races/laws/findReusedKeys";
import { findSplit } from "src/races/laws/findSplit";
import { findStuck } from "src/races/laws/findStuck";
import { findTwice } from "src/races/laws/findTwice";
import { findUnsent } from "src/races/laws/findUnsent";
import { findUnwanted } from "src/races/laws/findUnwanted";
import { findUseless } from "src/races/laws/findUseless";
import type { Snapshot } from "src/races/types/Snapshot";

/** Each of them lists what is wrong. The names are what a failure is called. */
export const LAWS: [name: string, find: (snapshot: Snapshot) => string[]][] = [
  ["rolled-back-is-never-sent", findUnsent],
  ["nobody-gets-it-twice", findTwice],
  ["one-key-one-content", findReusedKeys],
  ["the-same-is-one-message", findDoubled],
  ["one-push-for-a-group", findSplit],
  ["not-once-it-is-useless", findUseless],
  ["stopped-means-stopped", findIgnored],
  ["off-means-off", findUnwanted],
  ["no-needless-sms", findNeedless],
  ["the-outcome-is-honest", findLies],
  ["nothing-is-lost", findLost],
  ["nobody-gets-an-error", findCrashes],
  ["nobody-waits-for-ever", findStuck],
];
