import { Reporter } from "src/engine/Reporter";
import { Turns } from "src/engine/Turns";
import { Cleaner } from "src/engine/working/Cleaner";
import type { Engine } from "src/types/internal/Engine";

export const createEngine = ({
  witness = null,
  reporter,
  ...options
}: Pick<Engine, "app" | "store" | "environment"> &
  Partial<Pick<Engine, "witness" | "reporter">>): Engine => ({
  ...options,
  witness,
  reporter: reporter ?? new Reporter(options),
  turns: new Turns(),
  cleaner: new Cleaner(options),
});
