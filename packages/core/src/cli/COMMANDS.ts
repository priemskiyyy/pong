import { check } from "src/cli/check/check";
import { explain } from "src/cli/explain/explain";
import { showPreview } from "src/cli/preview/showPreview";
import type { Command } from "src/cli/types/Command";

export const COMMANDS = new Map<string, Command>([
  ["check", { words: 0, options: ["update", "accept"], run: check }],
  ["explain", { words: 2, options: [], run: explain }],
  ["preview", { words: 0, options: ["port"], run: showPreview }],
]);
