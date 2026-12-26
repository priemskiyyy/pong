import type { Example } from "src/types/internal/Example";
import type { PersonRecord } from "src/types/internal/PersonRecord";

/** The examples of an app, and the people they are shown to. */
export type Showcase = {
  /** By the name of the notification. */
  examples: Map<string, Example[]>;
  /** By their kind. */
  people: Map<string, PersonRecord[]>;
};
