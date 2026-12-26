import type { Boarding } from "src/types/internal/Boarding";

type Batch = { free: number; boarded: Boarding[] };

/** Each address is a message of its own for the provider, so those who boarded can be too many for one request. Nobody is split, and whoever has more addresses than a batch has seats gets one alone. So does whoever does not fit, after the others, who are more. */
export const splitBoarded = (boarded: Boarding[], max: number) => {
  const batches: Batch[] = [];
  const alone: Boarding[][] = [];

  for (const one of boarded) {
    if (!one.prepared.ready?.isBatched) {
      alone.push([one]);
      continue;
    }

    const seats = one.prepared.ready?.request.seats ?? 1;
    const batch = batches.find(({ free }) => free >= seats);

    if (batch === undefined) {
      batches.push({ free: max - seats, boarded: [one] });
    } else {
      batch.free -= seats;
      batch.boarded.push(one);
    }
  }

  return [...batches.map((batch) => batch.boarded), ...alone];
};
