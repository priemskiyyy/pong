import { toStableJson } from "src/engine/values/toStableJson";
import type { LockedExample } from "src/types/internal/LockedExample";

/** The same text for the same example, in whatever order somebody wrote its fields. */
export const writeExample = ({ data, secrets }: LockedExample) =>
  toStableJson({ data, secrets });
