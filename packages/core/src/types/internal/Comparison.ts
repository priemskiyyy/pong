import type { LockedNotification } from "src/types/internal/LockedNotification";

/** One notification of today, next to everything that the lock file knows it as: under its name, and under the ones it had before. */
export type Comparison = {
  name: string;
  before: LockedNotification[];
  today: LockedNotification;
};
