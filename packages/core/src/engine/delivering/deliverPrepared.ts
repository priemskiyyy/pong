import { handOver } from "src/engine/delivering/handOver";
import { lookAgain } from "src/engine/delivering/lookAgain";
import { payForMore } from "src/engine/delivering/payForMore";
import { announce } from "src/engine/settling/announce";
import type { Boarding } from "src/types/internal/Boarding";
import type { Engine } from "src/types/internal/Engine";

/** Looks again, hands over and writes down, for one delivery alone. */
export const deliverPrepared = async (
  engine: Engine,
  { taken, prepared }: Boarding,
) => {
  const seats = prepared.ready?.request.seats ?? 1;

  await payForMore(engine, taken.channel, seats - 1);

  const { leaving, entries } = await lookAgain(engine, taken, prepared);

  // Nothing comes between the last look and the provider. Whoever sees it or cancels it now would be too late.
  try {
    await handOver(engine, leaving);
  } finally {
    announce(engine, taken, entries);
  }
};
