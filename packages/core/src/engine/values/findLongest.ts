/** The longest pause that somebody asked for, or `null` if nobody did. */
export const findLongest = (pauses: (number | null)[]) => {
  const asked = pauses.flatMap((pause) => pause ?? []);

  if (asked.length === 0) {
    return null;
  }

  return Math.max(...asked);
};
