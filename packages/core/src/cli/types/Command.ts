import type { End } from "src/cli/types/End";
import type { Io } from "src/cli/types/Io";
import type { Request } from "src/cli/types/Request";
import type { Preview } from "src/types/Preview";

export type Command = {
  /** How many words belong to it. */
  words: number;
  /** What it understands besides `--app` and `--json`. */
  options: string[];
  run: (preview: Preview, request: Request, io: Io) => Promise<End>;
};
