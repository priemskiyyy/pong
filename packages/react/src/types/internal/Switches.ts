import type { OpenSettings } from "src/types/internal/OpenSettings";

/** The switches as the server knows them. `person` stands for whoever they belong to. */
export type Switches = { person: string; settings: OpenSettings };
