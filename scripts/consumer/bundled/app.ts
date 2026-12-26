import { words } from "@/words";
import { preview as simple } from "../pong.config";

// Only a bundler finds these two files, or tsx, or Bun.
export const preview = words.isBundled ? simple : null;
