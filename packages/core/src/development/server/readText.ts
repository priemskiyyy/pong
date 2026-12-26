import type { IncomingMessage } from "node:http";

const MAX = 100_000;

/** `null` if somebody sends far more than a form. */
export const readText = async (request: IncomingMessage) => {
  const parts: AsyncIterable<string> = request.setEncoding("utf8");
  let text = "";

  for await (const part of parts) {
    text += part;

    if (text.length > MAX) {
      return null;
    }
  }

  return text;
};
