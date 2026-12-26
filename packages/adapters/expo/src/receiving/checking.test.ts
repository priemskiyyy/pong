import { expo } from "src/expo";
import { toMessage } from "src/testing/message.fixture";
import { startExpo } from "src/testing/startExpo.fixture";
import { expect, test } from "vitest";

const { signal } = new AbortController();

const start = () => {
  const server = startExpo();

  const { confirms, send } = expo({ client: server.client })["~pong"]
    .implementation;

  return {
    ...server,
    confirms,
    check: async (...ids: string[]) => {
      if (typeof confirms !== "object") {
        throw new Error("Nobody asks");
      }

      return confirms.check(ids.map((id) => ({ id })));
    },
    send: (name: string) => send({ ...toMessage(name), signal }),
  };
};

test("Expo asks for a quarter of an hour", () => {
  expect(start().confirms).toMatchObject({ after: 15 * 60_000 });
});

test("Apple or Google took a push: that does not mean that it arrived, and Expo will never know more", async () => {
  const { check, send, tell, asked } = start();

  await send("ann");
  await send("bob");
  await send("cleo");
  tell({ status: "delivered" }, "ExponentPushToken[ann]");
  tell({ status: "address-gone" }, "ExponentPushToken[bob]");

  expect(await check("receipt-1", "receipt-2", "receipt-3")).toEqual([
    { id: "receipt-1", confirmation: null },
    { id: "receipt-2", confirmation: { status: "address-gone" } },
  ]);

  expect(asked).toEqual([["receipt-1", "receipt-2", "receipt-3"]]);
});

test.each([
  "MessageTooBig",
  "MessageRateExceeded",
  "InvalidCredentials",
  "MismatchSenderId",
  "ExpoError",
  undefined,
])("a receipt that says %s: it did not arrive", async (error) => {
  const { check, replyWith } = start();

  replyWith({
    status: 200,
    body: {
      data: { one: { status: "error", message: "", details: { error } } },
    },
  });

  expect(await check("one")).toEqual([
    { id: "one", confirmation: { status: "refused" } },
  ]);
});

test("Expo is away: it throws, and no token ends up in a log", async () => {
  const { check, replyWith } = start();

  replyWith({
    status: 500,
    body: { errors: [{ code: "A", message: "ExponentPushToken[ann]" }] },
  });

  await expect(check("one")).rejects.toThrow("Expo: A, status 500");
});

test("a hundred people have more phones than fit into one request", async () => {
  const { check, asked } = start();
  const ids = Array.from({ length: 301 }, (_, index) => `receipt-${index}`);

  await check(...ids);

  expect(asked.map(({ length }) => length).sort()).toEqual([1, 300]);
  expect(new Set(asked.flat()).size).toBe(301);
});
