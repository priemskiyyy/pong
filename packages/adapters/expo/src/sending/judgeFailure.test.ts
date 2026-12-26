import { createServer } from "node:http";
import { readFailure } from "src/readFailure";
import { judgeFailure } from "src/sending/judgeFailure";
import { toError } from "src/toError";
import { expect, test } from "vitest";

/** What Node really throws, as the SDK passes it on. */
const fail = async (url: string) => {
  try {
    await fetch(url);
  } catch (error) {
    return readFailure(error);
  }

  throw new Error("It worked");
};

const start = async (handle: Parameters<typeof createServer>[1]) => {
  const server = createServer(handle);

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  const port = typeof address === "object" ? address?.port : null;

  return { url: `http://127.0.0.1:${port}`, server };
};

test("nobody listens there: Expo has nothing, so the push waits", async () => {
  const { url, server } = await start(() => {});

  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });

  const failure = await fail(url);

  expect(failure.reason).toBe("ECONNREFUSED");
  expect(judgeFailure(failure)).toBe("busy");
});

test("the name does not exist: the push waits", async () => {
  const failure = await fail("http://nowhere.invalid");

  expect(failure.reason).toMatch(/^(?:ENOTFOUND|EAI_AGAIN)$/);
  expect(judgeFailure(failure)).toBe("busy");
});

test("the connection breaks after the request: nobody knows", async () => {
  const { url, server } = await start((_, response) => {
    response.destroy();
  });

  const failure = await fail(url);

  server.close();

  expect(judgeFailure(failure)).toBe("unknown");
  expect(`${toError(failure)}`).toBe("Error: Expo: UND_ERR_SOCKET");
});

test("something that is no error at all: nobody knows", () => {
  const failure = readFailure("no");

  expect(judgeFailure(failure)).toBe("unknown");

  expect(`${toError(failure)}`).toBe(
    "Error: Expo: an answer that makes no sense",
  );
});
