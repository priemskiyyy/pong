import type { Snapshot } from "src/effect/races/types/Snapshot";

/** Rolled back means never sent, and also never written down. */
export const findUnsent = ({ orders, requests, found }: Snapshot) => {
  const committed = new Set(
    orders.flatMap(({ id, state }) => {
      if (state !== "committed") {
        return [];
      }

      return [id];
    }),
  );

  return [...requests, ...found].flatMap(({ id }) => {
    if (committed.has(id)) {
      return [];
    }

    return [`somebody heard of "${id}", and nobody committed that`];
  });
};
