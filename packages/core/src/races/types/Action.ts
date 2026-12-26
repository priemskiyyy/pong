import type { Answered } from "src/races/types/Answered";
import type { ServerName } from "src/races/types/ServerName";
import type { Told } from "src/races/types/Told";

/** What can happen next. Two of them can happen at the same time. */
export type Action =
  | { type: "open" }
  | { type: "commit" }
  | { type: "roll back" }
  | { type: "send"; id: string; isInside: boolean }
  | { type: "seen"; id: string }
  | { type: "cancel"; id: string }
  | { type: "prefer"; isOn: boolean }
  /** Bob deletes his account. */
  | { type: "forget" }
  /** From now on, the app cannot say whether a3 and l3 are still true. Or it can again. */
  | { type: "trouble"; isOn: boolean }
  /** It can fall asleep before one of its statements, counted from the first one. */
  | { type: "work"; server: ServerName; nap: number | null }
  | { type: "wake"; server: ServerName }
  | { type: "die"; server: ServerName }
  /** The provider has it, and has not said so yet. */
  | { type: "take"; request: number }
  | { type: "answer"; request: number; answer: Answered | "unwanted" }
  | { type: "tell"; request: number; told: Told }
  | { type: "pass"; minutes: number }
  /** Everything comes to its end, and three weeks go by. */
  | { type: "rest" };
