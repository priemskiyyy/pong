type Words = { title: string; text: string; link: string };

/** What a person reads, and what it opens. `null` if one of the three is no text. */
export const readWords = (
  title: unknown,
  text: unknown,
  link: unknown,
): Words | null => {
  if (
    typeof title !== "string" ||
    typeof text !== "string" ||
    typeof link !== "string"
  ) {
    return null;
  }

  return { title, text, link };
};
