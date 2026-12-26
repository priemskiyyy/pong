import { getSize } from "src/sending/getSize";

const END = "…";

/** Cuts a text that needs more bytes than that, and never through a character, also not through an emoji that is made of several. */
export const shorten = (text: string, max: number) => {
  if (getSize(text) <= max) {
    return text;
  }

  let short = "";
  let size = getSize(END);

  for (const { segment } of new Intl.Segmenter().segment(text)) {
    // Without the two quotes around it.
    size += getSize(segment) - 2;

    if (size > max) {
      break;
    }

    short += segment;
  }

  return `${short}${END}`;
};
