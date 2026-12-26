import type { Next } from "src/types/internal/Next";

/** When a worker is needed again, or `null` if nothing waits. */
export const getNextTime = ({ channels, asks, chores }: Next) => {
  const times = [
    ...channels.map(({ due, free }) => Math.max(due, free)),
    ...asks.map(({ due }) => due),
    ...chores,
  ];

  if (times.length === 0) {
    return null;
  }

  return Math.min(...times);
};
