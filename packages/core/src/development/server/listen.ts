import type { IncomingMessage, ServerResponse } from "node:http";
import { isFromHere } from "src/development/server/isFromHere";
import { readText } from "src/development/server/readText";
import { writeAnswer } from "src/development/server/writeAnswer";
import type { PageAnswer } from "src/development/types/PageAnswer";
import type { PageRequest } from "src/development/types/PageRequest";
import { describeError } from "src/engine/values/describeError";

type Answer = (request: PageRequest) => Promise<PageAnswer>;

const answerSafely = async (
  request: IncomingMessage,
  answer: Answer,
): Promise<PageAnswer> => {
  if (!isFromHere(request)) {
    return {
      type: "refused",
      status: 403,
      sentence: "This page answers only http://localhost, on this computer",
    };
  }

  const text = await readText(request);

  if (text === null) {
    return { type: "refused", status: 413, sentence: "That is too long" };
  }

  const { method = "GET", url = "/" } = request;
  const { pathname, searchParams } = new URL(url, "http://localhost");

  try {
    return await answer({
      method,
      path: pathname,
      search: searchParams,
      fields: new URLSearchParams(text),
    });
  } catch (error) {
    console.error("pong: the page has no answer", error);

    return { type: "refused", status: 500, sentence: describeError(error) };
  }
};

/** On this computer only. There is no option for anything else, and there never should be. */
export const listen = async (port: number, answer: Answer) => {
  // Not at the top, so that an app that runs somewhere without it can still import development().
  const { createServer } = await import("node:http");

  const handleRequest = async (
    request: IncomingMessage,
    response: ServerResponse,
  ) => {
    const { status, headers, body } = writeAnswer(
      await answerSafely(request, answer),
    );

    response.writeHead(status, {
      ...headers,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      // Nobody else learns of this page. With "no-referrer", a browser would not say either that a button of the page itself was pressed.
      "referrer-policy": "same-origin",
    });
    response.end(body);
  };

  const server = createServer((request, response) => {
    handleRequest(request, response).catch(() => response.destroy());
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });

  return {
    close: async () => {
      const closed = new Promise<void>((resolve) => {
        server.close(() => resolve());
      });

      server.closeAllConnections();
      await closed;
    },
  };
};
