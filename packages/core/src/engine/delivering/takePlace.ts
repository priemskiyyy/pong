import { waitUntil } from "src/engine/delivering/waitUntil";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Verdict } from "src/types/internal/Verdict";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** Some providers take only so many messages in a while for each address. Whoever is ready and finds it busy lines up, and is prepared again when it is their turn. What is urgent never lines up. Whoever calls this holds the lock of the line. */
export const takePlace = async (
  app: AppImplementation,
  transaction: StoreTransaction,
  { channel, person, notification, waits }: StoredDelivery,
  { line, now }: { line: string; now: number },
): Promise<Verdict> => {
  const pause = app.channels.get(channel)?.pace.address ?? 0;
  const { free } = await transaction.pace.read(line);

  if (free <= now) {
    await transaction.pace.write({ name: line, person, free: now + pause });

    return { status: "go" };
  }

  if (notification.kind === "urgent") {
    return waitUntil(free);
  }

  // Whoever is back too early, or together with others because nobody worked for a while, keeps the place.
  const isBack = waits.for === "line" && waits.line === line;

  const { last, ahead } = await transaction.deliveries.inLine({
    line,
    before: isBack ? waits.place : null,
  });

  const place = isBack ? waits.place : (last ?? 0) + 1;

  return waitUntil(free + ahead * pause, {
    waits: { for: "line", line, place },
  });
};
