import { createServer } from "node:http";
import type { IncomingMessage } from "node:http";

type Request = { channel: string; key: string; body: string };

const readBody = async (request: IncomingMessage) => {
  let body = "";

  request.setEncoding("utf8");

  const chunks: AsyncIterable<unknown> = request;

  for await (const chunk of chunks) {
    body += `${chunk}`;
  }

  return body;
};

/** A provider that is reached over HTTP, like a real one. It answers with one status, or with one for each message of a batch. */
export const createProvider = async (
  answer: (request: Request) => Promise<number | number[]>,
) => {
  const server = createServer((request, response) => {
    const { url = "", headers } = request;

    readBody(request)
      .then((body) =>
        answer({
          channel: url.slice(1),
          key: `${headers["idempotency-key"]}`,
          body,
        }),
      )
      .then((answers) => {
        if (typeof answers === "number") {
          response.writeHead(answers).end();

          return;
        }

        response.writeHead(200).end(answers.join(" "));
      })
      // Whoever asked is dead.
      .catch(() => response.destroy());
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();

  if (address === null || typeof address === "string") {
    throw new Error("The provider has no port");
  }

  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () => server.close(),
  };
};
