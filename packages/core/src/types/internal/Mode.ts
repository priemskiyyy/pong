import type { Development } from "src/types/Development";
import type { Someone } from "src/types/Someone";

export type Mode<Recipients> =
  "live" | { only: Someone<Recipients>[] } | Development;
