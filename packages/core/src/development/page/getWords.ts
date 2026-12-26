import { getLook } from "src/development/page/getLook";
import { assertUnreachable } from "src/engine/values/assertUnreachable";

/** What a person reads first, and what stands under it. */
export const getWords = (content: unknown) => {
  const look = getLook(content);

  if (look.type === "email") {
    return { headline: look.subject, rest: null };
  }

  if (look.type === "card") {
    return { headline: look.title, rest: look.text };
  }

  if (look.type === "text") {
    return { headline: look.text, rest: null };
  }

  if (look.type === "data") {
    return { headline: JSON.stringify(content), rest: null };
  }

  return assertUnreachable(look);
};
