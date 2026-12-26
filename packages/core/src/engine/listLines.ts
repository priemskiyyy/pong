import type { StoredDelivery } from "src/types/StoredDelivery";

/** The lines that these stand in, each once. */
export const listLines = (deliveries: StoredDelivery[]) => {
  const lines = deliveries.flatMap(({ waits }) => {
    if (waits.for !== "line") {
      return [];
    }

    return [waits.line];
  });

  return [...new Set(lines)];
};
