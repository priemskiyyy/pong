import type { StoredDelivery } from "src/types/StoredDelivery";

/** Left at this time, or never. A provider gave it these ids, one for each address. */
export const leave = (left: number | null, ...ids: string[]) => ({
  lifecycle: {
    state: "done",
    left,
    receipts: ids.map((id) => ({
      id,
      address: `hash of ${id}`,
      said: null,
    })),
    asks: null,
  } satisfies StoredDelivery["lifecycle"],
});
