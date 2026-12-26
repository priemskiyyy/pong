import type { Kind } from "@priemskiyyy/pong";
import type { ExpoPushTicket } from "expo-server-sdk";
import { expo } from "src/expo";
import { readTicket } from "src/sending/readTicket";
import { toMessage } from "src/testing/message.fixture";
import { startExpo } from "src/testing/startExpo.fixture";
import type { PushMessage } from "src/types/internal/PushMessage";
import { expect, test } from "vitest";

const { signal } = new AbortController();

const start = () => {
  const server = startExpo();

  const { batch, send } = expo({ client: server.client })["~pong"]
    .implementation;

  return {
    ...server,
    send: (message: PushMessage) => send({ ...message, signal }),
    sendBatch: (...messages: PushMessage[]) =>
      batch?.send({ key: "push:batch", messages, signal }),
    /** Who was in each request. */
    listRequests: () =>
      server.requests.map((pushes) => pushes.map(({ to }) => to).sort()),
  };
};

const submitted = (id: string) => ({ status: "submitted", id });
const refused = { status: "rejected", reason: "refused" };
const busy = { status: "busy" };

/** It waits, and somebody hears why. */
const waitFor = (reason: string) => ({
  status: "busy",
  because: new Error(reason),
});

const toToken = (name: string) => `ExponentPushToken[${name}]`;
const ann = toMessage("ann");
const bob = toMessage("bob");
const cleo = toMessage("cleo");

test("everything that Expo needs is in the request", async () => {
  const { send, requests } = start();

  const answer = await send(
    toMessage("ann", {
      group: { id: "1f2e" },
      unsubscribe: "https://app.example/leave?token=1",
      content: { url: "https://app.example/rooms/1", badge: 3 },
    }),
  );

  expect(answer).toEqual(submitted("receipt-1"));

  expect(requests).toEqual([
    [
      {
        to: "ExponentPushToken[ann]",
        title: "Hello ann",
        body: "ann",
        data: {
          url: "https://app.example/rooms/1",
          unsubscribe: "https://app.example/leave?token=1",
        },
        badge: 3,
        sound: "default",
        priority: "high",
        interruptionLevel: "active",
        // Rounded down: a call that is over does not ring for another second.
        expiration: Date.parse("2026-01-02T12:00:00Z") / 1000,
        collapseId: "1f2e",
        tag: "1f2e",
      },
    ],
  ]);
});

test.each([
  {
    kind: "urgent",
    expected: {
      priority: "high",
      interruptionLevel: "time-sensitive",
      sound: "default",
    },
  },
  {
    kind: "activity",
    expected: {
      priority: "high",
      interruptionLevel: "active",
      sound: "default",
    },
  },
  {
    kind: "news",
    expected: {
      priority: "normal",
      interruptionLevel: "passive",
      sound: null,
    },
  },
] satisfies { kind: Kind; expected: object }[])(
  "$kind: how loud it is",
  async ({ kind, expected }) => {
    const { send, requests } = start();

    await send(toMessage("ann", { notification: { name: "a.b", kind } }));

    expect(requests).toEqual([[expect.objectContaining(expected)]]);
  },
);

test("a long text is cut, because Apple and Google refuse more than 4 KiB", async () => {
  const { send, taken } = start();

  // An emoji of four people, which are seven characters for a computer.
  const family = [0x1f468, 0x1f469, 0x1f467, 0x1f466]
    .map((person) => String.fromCodePoint(person))
    .join("\u200d");

  await send(
    toMessage("ann", {
      content: { title: "ü".repeat(1000), body: family.repeat(1000) },
    }),
  );

  const [push] = taken;
  const title = push?.title ?? "";
  const body = push?.body ?? "";

  expect(new TextEncoder().encode(title + body).length).toBeLessThan(3000);
  expect(title).toMatch(/^ü+…$/);
  // Never through the middle of a character.
  expect(body.replaceAll(family, "")).toBe("…");
});

test("in a batch, every answer belongs to its push", async () => {
  const { sendBatch, giveTicket, listRequests } = start();

  giveTicket(toToken("bob"), {
    status: "error",
    message: "",
    details: { error: "DeviceNotRegistered" },
  });

  expect(await sendBatch(ann, bob, cleo)).toEqual([
    submitted("receipt-1"),
    { status: "rejected", reason: "address-gone" },
    submitted("receipt-2"),
  ]);

  expect(listRequests()).toEqual([
    [toToken("ann"), toToken("bob"), toToken("cleo")],
  ]);
});

test.each([
  {
    error: "DeviceNotRegistered",
    answer: { ...refused, reason: "address-gone" },
  },
  { error: "MessageTooBig", answer: refused },
  { error: "DeveloperError", answer: refused },
  // Nobody wrote it down yet. It has no id, so it did not go out.
  { error: "SomethingNew", answer: refused },
  { error: undefined, answer: refused },
  { error: "MessageRateExceeded", answer: busy },
  { error: "ExpoError", answer: waitFor("Expo: ExpoError") },
  { error: "ProviderError", answer: waitFor("Expo: ProviderError") },
  // Not the fault of this push: it waits until somebody has repaired it.
  { error: "InvalidCredentials", answer: waitFor("Expo: InvalidCredentials") },
])("a ticket that says $error", async ({ error, answer }) => {
  const { send, replyWith } = start();

  replyWith({
    status: 200,
    body: { data: [{ status: "error", message: "", details: { error } }] },
  });

  expect(await send(ann)).toEqual(answer);
});

test("the phones belong to two projects, and Expo refuses that: each project gets a request of its own", async () => {
  const { sendBatch, moveTo, giveTicket, listRequests } = start();

  moveTo("@acme/preview", toToken("bob"));
  giveTicket(toToken("cleo"), { status: "error", message: "" });

  expect(await sendBatch(ann, bob, cleo)).toEqual([
    expect.objectContaining({ status: "submitted" }),
    expect.objectContaining({ status: "submitted" }),
    refused,
  ]);

  const [first, ...others] = listRequests();

  expect(first).toHaveLength(3);
  expect(others.sort()).toEqual([
    [toToken("ann"), toToken("cleo")],
    [toToken("bob")],
  ]);
});

test("Expo refuses a whole batch and does not say why: everybody gets a request of their own", async () => {
  const { sendBatch, replyWith, listRequests } = start();

  replyWith({ status: 400, body: { errors: [{ code: "SOMETHING" }] } });

  expect(await sendBatch(ann, bob)).toEqual([
    expect.objectContaining({ status: "submitted" }),
    expect.objectContaining({ status: "submitted" }),
  ]);

  expect(listRequests()).toHaveLength(3);
});

test("Expo does not name the project of every phone: everybody gets a request of their own", async () => {
  const { sendBatch, replyWith, listRequests } = start();
  const details = { "@a/b": [toToken("ann")], "@a/c": [toToken("bob")] };

  replyWith({
    status: 400,
    body: { errors: [{ code: "PUSH_TOO_MANY_EXPERIENCE_IDS", details }] },
  });

  await sendBatch(ann, bob, cleo);

  expect(listRequests().slice(1).sort()).toEqual([
    [toToken("ann")],
    [toToken("bob")],
    [toToken("cleo")],
  ]);
});

test("Expo refuses everything: each is asked once more, and then it is over", async () => {
  const { sendBatch, behave, listRequests } = start();

  behave("refused");

  expect(await sendBatch(ann, bob)).toEqual([refused, refused]);
  expect(listRequests()).toHaveLength(3);
});

test("the keys of the app are wrong: that is one reason for a whole batch, so somebody hears it once", () => {
  const ticket: ExpoPushTicket = {
    status: "error",
    message: "",
    details: { error: "InvalidCredentials" },
  };

  expect(readTicket(ticket)).toBe(readTicket(ticket));
});

test("two phones of different projects in one list, and one request breaks: only about that one nobody knows", async () => {
  const { sendBatch, moveTo, replyWith, countCalls } = start();

  moveTo("@acme/preview", toToken("bob"));
  await expect(sendBatch(ann, bob)).resolves.toHaveLength(2);

  replyWith(
    {
      status: 400,
      body: {
        errors: [
          {
            code: "PUSH_TOO_MANY_EXPERIENCE_IDS",
            details: { "@a/b": [toToken("ann")], "@a/c": [toToken("bob")] },
          },
        ],
      },
    },
    null,
  );

  const answers = await sendBatch(ann, bob);

  expect(answers).toHaveLength(2);
  expect(answers).toContainEqual(new Error("Expo: UND_ERR_SOCKET"));
  expect(answers).toContainEqual(
    expect.objectContaining({ status: "submitted" }),
  );
  expect(countCalls()).toBe(6);
});

test("something that is no token of Expo never reaches Expo, and does not stop the others", async () => {
  const { sendBatch, listRequests } = start();

  const native = toMessage("native", { address: { token: "fcm:APA91b" } });

  expect(await sendBatch(ann, native)).toEqual([
    submitted("receipt-1"),
    refused,
  ]);

  expect(await sendBatch(native)).toEqual([refused]);
  expect(listRequests()).toEqual([[toToken("ann")]]);
});

test.each([
  { status: 429, answer: busy },
  { status: 401, answer: waitFor("Expo: SOMETHING, status 401") },
  { status: 403, answer: waitFor("Expo: SOMETHING, status 403") },
])(
  "status $status is about the account or the speed: the push waits",
  async ({ status, answer }) => {
    const { send, sendBatch, replyWith, requests } = start();
    const reply = { status, body: { errors: [{ code: "SOMETHING" }] } };

    replyWith(reply, reply, reply);
    expect(await send(ann)).toEqual(answer);

    requests.length = 0;
    replyWith(reply, reply, reply);
    expect(await sendBatch(ann, bob)).toEqual([answer, answer]);
  },
);

test.each([
  { status: 500, body: { errors: [{ code: "SOMETHING" }] } },
  { status: 502, body: "<html>Bad gateway</html>" },
  { status: 408, body: { errors: [{ code: "SOMETHING" }] } },
  // An error in an answer that says everything is fine.
  { status: 200, body: { errors: [{ code: "SOMETHING" }] } },
  // Fewer tickets than pushes.
  { status: 200, body: { data: [] } },
])(
  "status $status with $body: nobody knows, and no token ends up in a log",
  async (reply) => {
    const { send, replyWith } = start();

    replyWith(reply);

    const error = await send(ann).then(
      () => null,
      (error: unknown) => `${error}`,
    );

    expect(error).toMatch(/^Error: Expo: /);
    expect(error).not.toContain("ExponentPushToken");
  },
);
