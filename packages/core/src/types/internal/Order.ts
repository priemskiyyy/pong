/** What the app wants to change for the person who holds the phone. */
export type Order =
  | { type: "seen"; which: { id: string } }
  | { type: "seen"; which: "all"; until: { id: string } }
  | { type: "prefer"; all: object; each: object };
