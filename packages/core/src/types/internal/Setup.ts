import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { OpenStore } from "src/types/internal/OpenStore";

/** What `new Pong()` was given, before anybody says what is served. */
export type Setup = Pick<
  AppImplementation,
  "channels" | "people" | "plugins" | "only" | "development"
> & { store: OpenStore };
