import { startApp } from "src/testing/startApp.fixture";
import { startTwilio } from "src/testing/startTwilio.fixture";
import { expect, onTestFinished, test } from "vitest";

const start = async () => {
  const server = await startTwilio();

  onTestFinished(server.close);

  const { send, ...app } = startApp({ client: server.client });

  return {
    ...server,
    ...app,
    /** Sends one, and says what became of it. */
    send: async (to?: string) => {
      const { explain } = await send(to);

      return explain();
    },
  };
};

test.each([
  [21211, "is no number"],
  [21614, "is no phone that gets an SMS"],
])("%i: this %s, and the app hears that it can forget it", async (code) => {
  const { send, refuseWith, gone, thrown } = await start();

  refuseWith(400, code);

  expect(await send()).toEqual({ status: "failed", reason: "address-gone" });
  expect(gone).toEqual(["+15551234567"]);
  expect(thrown).toEqual([]);
});

test.each([
  [400, 21408, "nobody allowed this country"],
  [400, 21612, "this sender does not reach this phone"],
  [400, 21617, "it is too long"],
  [400, 99999, "Twilio has a new word"],
])(
  "%i, %i: %s. It is refused, and nobody forgets the number",
  async (status, code) => {
    const { send, refuseWith, gone } = await start();

    refuseWith(status, code);

    expect(await send()).toEqual({ status: "failed", reason: "refused" });
    expect(gone).toEqual([]);
  },
);

test("somebody answered STOP to this sender before: they get no SMS, and the next one does not even ask Twilio", async () => {
  const { send, behave, countRequests, gone, thrown } = await start();

  behave("unwanted", "+15551234567");

  expect(await send()).toEqual({ status: "failed", reason: "unwanted" });
  expect(await send()).toEqual({ status: "dropped", by: "preferences" });
  expect(await send("+15557654321")).toMatchObject({ status: "submitted" });
  expect(countRequests()).toBe(2);
  expect(gone).toEqual([]);
  expect(thrown).toEqual([]);
});

test.each([
  [401, 20003, "the token is wrong"],
  [403, 20005, "the account is closed"],
  [404, 20404, "the account does not exist"],
  [400, 21212, "the sender is no sender"],
  [400, 21606, "the sender cannot send an SMS"],
  [400, 21608, "a trial account sends only to numbers of its own"],
  [400, 21701, "the messaging service does not exist"],
  [400, 21704, "the messaging service has no number"],
])(
  "%i, %i: %s. No message is lost because of that, and somebody hears it",
  async (status, code) => {
    const { send, refuseWith, thrown } = await start();

    refuseWith(status, code);

    expect(await send()).toMatchObject({ status: "pending" });
    expect(thrown).toEqual([`Error: Twilio: ${code}, status ${status}`]);
  },
);

test.each([
  [429, 20429],
  [400, 21611],
])(
  "%i, %i: too many, so it waits, and nobody has to do anything",
  async (status, code) => {
    const { send, refuseWith, thrown } = await start();

    refuseWith(status, code);

    expect(await send()).toMatchObject({ status: "pending" });
    expect(thrown).toEqual([]);
  },
);

test.each([
  [407, "<html>Who are you?</html>"],
  [400, "Bad Request"],
  [408, ""],
  [413, "{}"],
])(
  "%i without a code of Twilio came from something in between: Twilio took nothing, so the message waits",
  async (status, body) => {
    const { send, replyWith, thrown } = await start();

    replyWith({ status, body });

    expect(await send()).toMatchObject({ status: "pending" });
    expect(thrown).toEqual([`Error: Twilio: no code, status ${status}`]);
  },
);

test("429 without a code of Twilio is still only too many", async () => {
  const { send, replyWith, thrown } = await start();

  replyWith({ status: 429, body: "Slow down" });

  expect(await send()).toMatchObject({ status: "pending" });
  expect(thrown).toEqual([]);
});

test("a certificate that nobody trusts: Node looks before the first byte, so the message waits", async () => {
  const { send, thrown } = startApp({
    client: () => ({
      messages: {
        create: () =>
          Promise.reject(
            Object.assign(new Error("self-signed certificate"), {
              code: "DEPTH_ZERO_SELF_SIGNED_CERT",
            }),
          ),
      },
    }),
  });

  const { explain } = await send();

  expect(await explain()).toMatchObject({ status: "pending" });
  expect(thrown).toEqual(["Error: Twilio cannot be reached"]);
});

test.each([
  ["Twilio broke", { status: 500, body: "+15551234567" }],
  ["something in between broke", { status: 502, body: "<html>" }],
  ["the answer is a page", { status: 201, body: "<html>+15551234567" }],
  ["the connection broke", null],
])(
  "%s: Twilio may have taken it, so nobody claims to know, and the error names nobody",
  async (_, reply) => {
    const { send, replyWith, thrown } = await start();

    replyWith(reply);

    expect(await send()).toEqual({
      status: "indeterminate",
      reason: "crashed",
    });

    expect(thrown).toHaveLength(1);
    expect(thrown.join()).not.toMatch(/1555|html|token/);
  },
);

test("nobody can reach Twilio: nothing left, so the message waits", async () => {
  const server = await startTwilio();

  await server.close();

  const { send, thrown } = startApp({ client: server.client });
  const { explain } = await send();

  expect(await explain()).toMatchObject({ status: "pending" });
  expect(thrown).toEqual(["Error: Twilio cannot be reached"]);
});

test("a client that cannot be made keeps the message, and nobody reads the token in a log", async () => {
  const { send, thrown } = startApp({
    client: () => {
      throw new Error("token-secret is wrong");
    },
  });

  const { explain } = await send();

  expect(await explain()).toMatchObject({ status: "pending" });

  expect(thrown).toEqual([
    "Error: The client of Twilio cannot be made. Are its account and its token right?",
  ]);
});

test("one client for all messages, or each of them would open a connection of its own", async () => {
  const { client, close, taken } = await startTwilio();

  onTestFinished(close);

  let made = 0;

  const { send } = startApp({
    client: () => {
      made += 1;

      // The first time, the token was not there yet.
      if (made === 1) {
        throw new Error("username is required");
      }

      return client();
    },
  });

  await send();
  await send("+15551234568");
  await send("+15551234569");

  expect(taken).toHaveLength(2);
  expect(made).toBe(2);
});

test.each(["0170 1234567", "5551234567", "+0170123456", "+1 555 123 4567"])(
  '"%s" does not say which country: no stranger gets it, and the app does not lose the number',
  async (number) => {
    const { send, countRequests, gone } = await start();

    expect(await send(number)).toEqual({ status: "failed", reason: "refused" });
    expect(countRequests()).toBe(0);
    expect(gone).toEqual([]);
  },
);

test("the number of another channel of Twilio is handed on as it is", async () => {
  const { send, taken } = await start();

  await send("whatsapp:+15551234567");

  expect(taken).toMatchObject([{ To: "whatsapp:+15551234567" }]);
});
