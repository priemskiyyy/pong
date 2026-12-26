import { readWords } from "src/engine/delivering/readWords";
import { isRecord } from "src/engine/values/isRecord";

const getLink = (opens: unknown) => {
  if (isRecord(opens)) {
    return opens.link;
  }

  return opens;
};

/** What `content` of a notification returned: words with their link, and the page or the link as it was made. */
export const readCommon = (name: string, content: unknown) => {
  if (isRecord(content)) {
    const { title, text, opens } = content;
    const words = readWords(title, text, getLink(opens));

    if (words !== null) {
      return { words, opens };
    }
  }

  throw new TypeError(
    `content of ${name} has to return { title, text, opens }, and opens comes from pages() or link()`,
  );
};
