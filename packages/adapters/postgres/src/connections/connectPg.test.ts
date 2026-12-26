import { createServer } from "node:net";
import { Pool } from "pg";
import { connectPg } from "src/connections/connectPg";
import { expect, onTestFinished, test } from "vitest";

const toPacket = (type: string, content: string) => {
  const body = Buffer.from(content, "latin1");
  const length = Buffer.alloc(4);

  length.writeInt32BE(body.length + 4);

  return Buffer.concat([Buffer.from(type), length, body]);
};

/** What a server sends that takes a connection and shuts down right after it. */
const WELCOME_AND_GOODBYE = Buffer.concat([
  toPacket("R", "\0\0\0\0"),
  toPacket("Z", "I"),
  toPacket("E", "SFATAL\0C57P01\0Mterminating connection\0\0"),
]);

/** A Postgres that never gets to the first statement. */
const startServer = async () => {
  const server = createServer((socket) => {
    socket.on("error", () => {});
    socket.once("data", () => socket.end(WELCOME_AND_GOODBYE));
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  onTestFinished(() => {
    server.close();
  });

  const address = server.address();

  if (address === null || typeof address === "string") {
    throw new Error("The server has no port");
  }

  return address.port;
};

test("a new connection breaks before anybody could use it: that is an error, and not the end of the process", async () => {
  const pool = new Pool({ host: "127.0.0.1", port: await startServer() });

  onTestFinished(() => pool.end());

  await expect(
    connectPg(pool).transaction(async () => "never"),
  ).rejects.toThrow();
});
