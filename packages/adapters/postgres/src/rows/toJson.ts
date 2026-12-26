const ESCAPED = /\\(?:u[\da-f]{4}|.)/g;

/** Postgres keeps no zero byte and no half of a pair, such as an emoji that a preview cut in two. Both become the replacement character. */
export const toJson = (value: unknown) =>
  JSON.stringify(value).replaceAll(ESCAPED, (escaped) => {
    if (escaped === "\\u0000" || escaped.startsWith("\\ud")) {
      return "\\ufffd";
    }

    return escaped;
  });
