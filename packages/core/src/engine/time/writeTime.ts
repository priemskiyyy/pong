/** `2026-12-24 12:00:00`, in UTC, so that it is the same on every computer. */
export const writeTime = (at: Date) =>
  at.toISOString().slice(0, 19).replace("T", " ");
