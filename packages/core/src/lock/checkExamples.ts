import { openVault } from "src/examples/openVault";
import { compareLock } from "src/lock/compareLock";
import { lockExample } from "src/lock/lockExample";
import { readLock } from "src/lock/readLock";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Example } from "src/types/internal/Example";
import type { LockedExample } from "src/types/internal/LockedExample";

/** The app of today with its examples, next to a lock file as it was read. */
export const checkExamples = async (
  implementation: AppImplementation,
  examples: Map<string, Example[]>,
  lock: unknown,
) => {
  const app = openVault(implementation);
  const locked = new Map<string, LockedExample[]>();

  for (const [name, list] of examples) {
    locked.set(
      name,
      await Promise.all(list.map((one) => lockExample(app, name, one))),
    );
  }

  return compareLock(app, locked, readLock(lock));
};
