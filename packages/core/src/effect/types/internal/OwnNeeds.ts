import type { AskedBy } from "src/effect/types/internal/AskedBy";

/** What the own words of a channel need. An app can choose between two ways to use it, and only one of them asks somebody. */
export type OwnNeeds<Use> = Use extends { content?: infer Content }
  ? AskedBy<Content>
  : never;
