import { createServer, request } from "node:http";
import { isRecord } from "src/engine/values/isRecord";

type Options = {
  method?: "GET" | "POST";
  headers?: { [name: string]: string };
  body?: string;
  host?: string;
};

type Shown = { at: string; channel: string; [field: string]: unknown };

/** One that nobody uses right now. */
export const findPort = async () => {
  const server = createServer();

  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );

  const address = server.address();

  await new Promise((resolve) => server.close(resolve));

  if (!isRecord(address) || typeof address.port !== "number") {
    throw new Error("There is no port");
  }

  return address.port;
};

/** Unlike `fetch`, it sends the headers that a browser would not let a page choose. */
export const ask = (
  port: number,
  path: string,
  { method = "GET", headers = {}, body = "", host = "127.0.0.1" }: Options = {},
) =>
  new Promise<{ status: number; text: string }>((resolve, reject) => {
    const asked = request({ host, port, path, method, headers }, (response) => {
      let text = "";

      response.setEncoding("utf8");
      response.on("data", (part: string) => {
        text += part;
      });
      response.on("end", () =>
        resolve({ status: response.statusCode ?? 0, text }),
      );
    });

    asked.on("error", reject);
    asked.end(body);
  });

export const press = (
  port: number,
  path: string,
  body: string,
  headers: { [name: string]: string } = {},
) => ask(port, path, { method: "POST", body, headers });

const isShown = (value: unknown): value is Shown =>
  isRecord(value) && typeof value.channel === "string";

/** The page as data, the way an agent reads it. */
export const readOutbox = async (port: number) => {
  const { text } = await ask(port, "/outbox.json");
  const outbox: unknown = JSON.parse(text);

  const read = (part: string) => {
    if (!isRecord(outbox) || !Array.isArray(outbox[part])) {
      throw new Error(`There is no "${part}" in ${text}`);
    }

    return outbox[part].filter(isShown);
  };

  return {
    sent: read("sent"),
    waiting: read("waiting"),
    stopped: read("stopped"),
    errors: read("errors"),
  };
};
