import { WORDS } from "src/sample/WORDS";

/** A template is for everybody, also for guests and teams, so it only knows that the language is a string. */
export const getWords = (locale: string) => {
  if (locale === "uk") {
    return WORDS.uk;
  }

  return WORDS.en;
};
