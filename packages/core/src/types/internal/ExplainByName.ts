import type { Explained } from "src/types/Explained";
import type { Values } from "src/types/internal/Values";

/** `explain` for whoever has only the name as a text, like the command line. */
export type ExplainByName = (
  name: string,
  which: Values,
) => Promise<Explained<string, string>[]>;
