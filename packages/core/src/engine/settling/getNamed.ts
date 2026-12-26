import type { Receipt } from "src/types/internal/Receipt";

/** The id that stands for all addresses in the history: the first one that the provider gave. */
export const getNamed = (receipts: Receipt[]) => {
  const named = receipts.find(({ id }) => id !== null);

  return named?.id ?? null;
};
