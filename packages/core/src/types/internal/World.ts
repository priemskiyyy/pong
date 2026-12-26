import type { MemoryDatabase } from "src/store/MemoryDatabase";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Environment } from "src/types/internal/Environment";
import type { OpenStore } from "src/types/internal/OpenStore";

/** Where a plan takes place. */
export type World = {
  app: AppImplementation;
  /** It belongs to this plan alone, and is written to. */
  database: MemoryDatabase;
  /** How far back the store of the app remembers. */
  history: OpenStore["history"];
  environment: Environment;
};
