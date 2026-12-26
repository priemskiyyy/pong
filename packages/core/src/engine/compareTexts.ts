/** By their characters, and not by the rules of a language, so that every server and every store agrees. */
export const compareTexts = (one: string, other: string) => {
  if (one === other) {
    return 0;
  }

  if (one < other) {
    return -1;
  }

  return 1;
};
