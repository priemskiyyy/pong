import type { OwnNeeds } from "src/effect/types/internal/OwnNeeds";

/** What the own words of all channels need together. */
export type ContentNeeds<Uses> = {
  [Name in keyof Uses]: OwnNeeds<Uses[Name]>;
}[keyof Uses];
