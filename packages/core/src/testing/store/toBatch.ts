import type { StoredBatch } from "src/types/StoredBatch";

export const toBatch = (
  id: string,
  change: Partial<StoredBatch> = {},
): StoredBatch => ({
  id,
  changed: 1000,
  lifecycle: { state: "open" },
  ...change,
});
