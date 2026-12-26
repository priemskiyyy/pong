/** Somebody works on a delivery until then. Every time it is taken, the lease has a new id. */
export type Lease = { id: string; until: number };
