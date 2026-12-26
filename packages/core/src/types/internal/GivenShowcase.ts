import type { Example } from "src/types/internal/Example";

/** What `examples` and `people` look like without their types. */
export type GivenShowcase = {
  examples: { [feature: string]: { [name: string]: Example[] } };
  people: { [who: string]: object[] };
};
