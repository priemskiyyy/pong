import type { CheckedLock } from "src/types/CheckedLock";

/** What `pong check` found, without the file that it would write. */
export type Checked = Omit<CheckedLock, "lock">;
