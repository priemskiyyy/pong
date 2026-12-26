/** A line on which every request waits until the test lets it through. */
export const hold = <Answer>() => {
  const waiting: (() => void)[] = [];

  return {
    carry: async (answer: () => Promise<Answer>) => {
      await new Promise<void>((resolve) => {
        waiting.push(resolve);
      });

      return answer();
    },
    /** The server has answered, and only the way back takes its time. */
    delay: async (answer: () => Promise<Answer>) => {
      const known = await answer();

      await new Promise<void>((resolve) => {
        waiting.push(resolve);
      });

      return known;
    },
    count: () => waiting.length,
    /** The oldest one goes on. */
    release: () => waiting.shift()?.(),
  };
};
