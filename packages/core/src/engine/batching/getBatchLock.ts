/** Whoever holds it decides what becomes of a batch. Always taken after the deliveries, because nobody who holds one of them may wait for the others. */
export const getBatchLock = (id: string) => `batch ${id}`;
