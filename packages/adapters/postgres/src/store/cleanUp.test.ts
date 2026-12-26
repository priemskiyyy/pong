import type { StoredDelivery } from "@priemskiyyy/pong";
import { connectPg } from "src/connections/connectPg";
import { postgres } from "src/postgres";
import { cleanUp } from "src/store/cleanUp";
import { createTransaction } from "src/store/createTransaction";
import { createDatabase } from "src/testing/database.fixture";
import type { Query } from "src/types/internal/Query";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";

const database = await createDatabase();
const { transaction } = connectPg(database.pool);

beforeAll(() => postgres(database).migrate());
beforeEach(() => database.empty());
afterAll(() => database.end());

const delivery: StoredDelivery = {
  id: "delivery",
  notification: { name: "a.b", kind: "activity" },
  channel: "push",
  person: "bob",
  group: null,
  unless: null,
  start: 1000,
  due: 1000,
  waits: { for: "time" },
  tries: 0,
  lifecycle: {
    state: "done",
    left: 1000,
    receipts: [{ id: "receipt", address: "hash", said: null }],
    asks: null,
  },
  messages: [{ id: "message", expires: 9000, threw: 0, stopped: null }],
  copy: null,
};

const write = async (query: Query) => {
  const { messages, deliveries } = createTransaction(query);

  await messages.insert({
    id: "message",
    name: "a.b",
    person: "bob",
    key: "key",
    data: { n: 1 },
    group: null,
    sent: 1000,
    seen: null,
    trace: null,
  });
  await deliveries.write(delivery);
};

/** What a webhook does that says after a month: this address is gone. */
const bounce = async (query: Query) => {
  const { deliveries, history } = createTransaction(query);

  await deliveries.lock(["delivery"]);
  await history.add([
    {
      message: "message",
      channel: "push",
      at: 9000,
      outcome: { status: "failed", reason: "address-gone" },
    },
  ]);
};

/** What somebody does who sends the same by hand on another channel. */
const resend = async (query: Query) => {
  const { messages, deliveries } = createTransaction(query);

  await messages.withKey({ names: ["a.b"], person: "bob", key: "key" });
  await deliveries.write({
    ...delivery,
    id: "another",
    channel: "email",
    lifecycle: { state: "pending" },
  });
};

/** Somebody else comes and commits right before one of its statements. */
const cleanUpWith = (
  statement: number,
  other: (query: Query) => Promise<void>,
) => {
  let count = 0;

  return transaction((query) =>
    cleanUp(
      async (text, values) => {
        count += 1;

        if (count === statement) {
          await transaction(other);
        }

        return query(text, values);
      },
      { now: 9000, messages: 5000, keys: 0, max: 9 },
    ),
  );
};

const look = () =>
  transaction(async (query) => {
    const { messages, deliveries, history } = createTransaction(query);
    const [message] = await messages.read(["message"]);

    return {
      data: message?.data,
      deliveries: (await deliveries.withMessages(["message"])).length,
      history: (await history.read(["message"])).length,
    };
  });

test.each([1, 2])(
  "a webhook writes news right before statement %i: nothing is deleted",
  async (statement) => {
    await transaction(write);

    expect(await cleanUpWith(statement, bounce)).toEqual({
      messages: 0,
      keys: 0,
      paces: 0,
      batches: 0,
    });
    expect(await look()).toEqual({ data: { n: 1 }, deliveries: 1, history: 1 });
  },
);

test("somebody sends the same again right before it begins: nothing is deleted", async () => {
  await transaction(write);

  expect(await cleanUpWith(1, resend)).toEqual({
    messages: 0,
    keys: 0,
    paces: 0,
    batches: 0,
  });
  expect(await look()).toEqual({ data: { n: 1 }, deliveries: 2, history: 0 });
});

test("nobody comes: it is deleted", async () => {
  await transaction(write);

  expect(await cleanUpWith(0, bounce)).toEqual({
    messages: 1,
    keys: 0,
    paces: 0,
    batches: 0,
  });
  expect(await look()).toEqual({ data: null, deliveries: 0, history: 0 });
});
