import type { Outgoing } from "@priemskiyyy/pong";
import { sendWithExpo } from "src/sendWithExpo";
import { toMessage } from "src/testing/message.fixture";
import { startExpo } from "src/testing/startExpo.fixture";
import type { ExpoClient } from "src/types/internal/ExpoClient";
import type { PushAddress } from "src/types/PushAddress";
import type { PushWords } from "src/types/PushWords";
import { expect, test } from "vitest";

type ToData = (
  message: Outgoing<PushAddress, PushWords>,
) => { [name: string]: unknown } | null;

const toOwn = (name: string, body = name) => ({
  ...toMessage(name, { content: { title: "Ann", body } }),
  page: null,
});

const names = ["ann", "bob", "cleo"];

const start = (toData: ToData, wrap = (client: ExpoClient) => client) => {
  const server = startExpo();

  const channel = sendWithExpo<PushWords>({
    client: () => wrap(server.client()),
    toData,
  });

  return {
    ...server,
    channel,
    send: (body?: string) => channel.send(toOwn("ann", body)),
    sendAll: () =>
      channel.batch.send({
        messages: names.map((name) => toOwn(name)),
      }),
  };
};

test("the data of one push cannot be made: it waits, somebody hears why, and the others leave", async () => {
  const { sendAll, taken } = start(({ content }) => {
    if (content.body === "bob") {
      throw new Error("Bob has no room");
    }

    return { room: content.body };
  });

  expect(await sendAll()).toMatchObject([
    { status: "submitted" },
    { status: "busy", because: new Error("Bob has no room") },
    { status: "submitted" },
  ]);
  expect(taken.map(({ data }) => data)).toEqual([
    { room: "ann" },
    { room: "cleo" },
  ]);
});

test("the same for one alone, and nothing leaves", async () => {
  const { send, requests } = start(() => {
    throw new Error("Nobody has a room");
  });

  expect(await send()).toEqual({
    status: "busy",
    because: new Error("Nobody has a room"),
  });
  expect(requests).toEqual([]);
});

test.each([0, 1_000, 2_900, 3_300, 3_450, 3_600, 5_000])(
  "with %d bytes of data, a push has room for its words and fits into 4 KiB, or it is refused",
  async (length) => {
    const { send, taken } = start(() => ({ room: "a".repeat(length) }));
    const { status } = await send("wrote to you. ".repeat(500));

    const sizes = taken.map(
      ({ title, body, data }) =>
        new TextEncoder().encode(JSON.stringify({ title, body, data })).length,
    );

    expect(status).toBe(length < 3_400 ? "submitted" : "rejected");
    expect(sizes.filter((size) => size > 3_600)).toEqual([]);
    expect(taken.filter(({ body }) => body.length < 50)).toEqual([]);
  },
);

test("a client that cannot be made any more when it comes to the receipts: nobody hears its token", async () => {
  let isLocked = false;

  const { channel, send } = start(
    () => ({}),
    (client) => {
      if (isLocked) {
        throw new Error("Bearer secret is no header");
      }

      return client;
    },
  );

  await send();
  isLocked = true;

  await expect(channel.confirms.check([{ id: "receipt-1" }])).rejects.toEqual(
    new Error("The client of Expo cannot be made. Is its access token right?"),
  );
});
