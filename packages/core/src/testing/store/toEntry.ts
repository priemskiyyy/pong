import type { StoredEntry } from "src/types/StoredEntry";

export const toEntry = (message: string, at: number): StoredEntry => ({
  message,
  channel: "push",
  at,
  outcome: { status: "submitted", id: null },
});
