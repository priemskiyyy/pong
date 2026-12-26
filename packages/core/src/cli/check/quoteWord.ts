/** One word for a shell, whatever is in it. */
export const quoteWord = (word: string) => {
  if (/^[\w.-]+$/.test(word)) {
    return word;
  }

  return `'${word.replaceAll("'", `'\\''`)}'`;
};
