import type { Shot } from "src/examples/types/Shot";
import type { Foretold } from "src/types/internal/Foretold";

type Told = Foretold["channels"] extends Map<string, infer One> ? One : never;

/** One channel of the notification that is open: how it looks, and what would become of it. */
export type Shown = { channel: string; shot: Shot; told: Told | null };
