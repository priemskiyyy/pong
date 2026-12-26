import { none } from "src/laws/people.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { ann, bob, startReceipts } from "src/laws/receipts.fixture";
import type { Duration } from "src/types/Duration";
import { expect, test } from "vitest";

const one = { to: bob, n: 1 };

test("the provider is asked after a while, about everybody at once, and never again when it has answered", async () => {
  const { call, advance, asked, explain } = startReceipts();

  await call({ to: [bob, ann], n: 1 }, none);
  await advance("14m");

  expect(asked).toEqual([]);
  expect((await explain()).push).toBe("submitted id of bob one");

  await advance("3d");

  expect(asked).toEqual([
    { ids: ["id of ann one", "id of bob one"], minute: 15 },
  ]);
  expect((await explain()).push).toBe("delivered id of bob one");
});

test("there is no receipt yet: it is asked again, less and less often, and after a day nobody asks any more", async () => {
  const { call, advance, answerWith, listMinutes, explain } = startReceipts();

  answerWith(async () => []);
  await call(one, none);
  await advance("7d");

  expect(listMinutes()).toEqual([15, 30, 60, 120, 240, 480, 960]);
  expect((await explain()).push).toBe("submitted id of bob one");
});

test.each<{ after: Duration; hours: number[] }>([
  { after: "1d", hours: [24, 36, 48] },
  { after: "2d", hours: [48, 60, 72] },
  { after: "7d", hours: [168, 180, 192] },
])(
  "the provider wants to be asked after $after, and does not know yet: it is asked again within the next day",
  async ({ after, hours }) => {
    const { call, advance, answerWith, listMinutes } = startReceipts({ after });

    answerWith(async () => []);
    await call(one, none);
    await advance("14d");

    expect(listMinutes()).toEqual(hours.map((hour) => hour * 60));
  },
);

test("the address was dead: the app hears it, and the sms goes out", async () => {
  const { call, advance, answerWith, dead, explain } = startReceipts();

  answerWith(async (ids) =>
    ids.map((id) => ({ id, confirmation: { status: "address-gone" } })),
  );
  await call(one, none);
  await advance("15m");

  expect(dead).toEqual([{ token: "bob one" }]);
  expect(await explain()).toEqual({
    push: "failed address-gone",
    sms: "submitted",
  });
});

test("two phones, and only one receipt is ready: later it is asked about the other one alone", async () => {
  const { call, advance, answerWith, asked, explain } = startReceipts({
    tokens: ["one", "two"],
  });

  answerWith(async ([first]) => [
    { id: `${first}`, confirmation: { status: "address-gone" } },
  ]);
  await call(one, none);
  await advance("20m");

  expect(await explain()).toEqual({
    push: "submitted id of bob one",
    sms: "skipped not-needed",
  });

  await advance("1d");

  expect(asked).toEqual([
    { ids: ["id of bob one", "id of bob two"], minute: 15 },
    { ids: ["id of bob two"], minute: 30 },
  ]);
  expect(await explain()).toEqual({
    push: "failed address-gone",
    sms: "submitted",
  });
});

test("the provider will never say more: nobody asks again, and it was sent", async () => {
  const { call, advance, answerWith, listMinutes, thrown, explain } =
    startReceipts();

  answerWith(async (ids) => ids.map((id) => ({ id, confirmation: null })));
  await call(one, none);
  await advance("7d");

  expect(listMinutes()).toEqual([15]);
  expect(thrown).toEqual([]);
  expect(await explain()).toEqual({
    push: "submitted id of bob one",
    sms: "skipped not-needed",
  });
});

test("the provider will never say more about one of two phones: only the other one is asked about, and one dead phone is no failure", async () => {
  const { call, advance, answerWith, asked, dead, explain } = startReceipts({
    tokens: ["one", "two"],
  });

  answerWith(async ([first]) => [{ id: `${first}`, confirmation: null }]);
  await call(one, none);
  await advance("20m");
  answerWith(async (ids) =>
    ids.map((id) => ({ id, confirmation: { status: "address-gone" } })),
  );
  await advance("1d");

  expect(asked).toEqual([
    { ids: ["id of bob one", "id of bob two"], minute: 15 },
    { ids: ["id of bob two"], minute: 30 },
  ]);
  expect(dead).toEqual([{ token: "bob two" }]);
  expect(await explain()).toEqual({
    push: "submitted id of bob one",
    sms: "skipped not-needed",
  });
});

test("the provider says that a phone is dead, and that it will never say more: it is dead, in whatever order this comes", async () => {
  const { call, advance, answerWith, dead, explain } = startReceipts();

  answerWith(async () => [
    { id: "id of bob one", confirmation: { status: "address-gone" } },
    { id: "id of ann one", confirmation: null },
    { id: "id of ann one", confirmation: { status: "address-gone" } },
    { id: "id of bob one", confirmation: null },
  ]);
  await call({ to: [bob, ann], n: 1 }, none);
  await advance("1d");

  expect(dead).toHaveLength(2);
  expect((await explain(bob)).push).toBe("failed address-gone");
  expect((await explain(ann)).push).toBe("failed address-gone");
});

test("the provider is away: that is heard, and it is asked again later", async () => {
  const { call, advance, answerWith, listMinutes, thrown, explain } =
    startReceipts();

  answerWith(async () => {
    throw new Error("Nobody is there");
  });
  await call(one, none);
  await advance("20m");

  expect(thrown).toEqual(["Error: Nobody is there"]);

  answerWith(async (ids) =>
    ids.map((id) => ({ id, confirmation: { status: "delivered" } })),
  );
  await advance("1d");

  expect(listMinutes()).toEqual([15, 30]);
  expect((await explain()).push).toBe("delivered id of bob one");
});

test("the provider never answers: nobody waits for it for long", async () => {
  const { call, advance, answerWith, thrown } = startReceipts({ patience: 50 });

  answerWith(() => new Promise(() => {}));
  await call(one, none);
  await advance("20m");

  expect(thrown).toEqual(["TimeoutError: No answer after 50 ms"]);
});

test("one answer is about a message that nobody knows, and one is nonsense: the others count", async () => {
  const { call, advance, answerWith, thrown, explain } = startReceipts();

  answerWith(async () => [
    { id: "id of somebody", confirmation: { status: "delivered" } },
    pretend({ id: "id of ann one", confirmation: { status: "ok" } }),
    { id: "id of bob one", confirmation: { status: "delivered" } },
  ]);
  await call({ to: [bob, ann], n: 1 }, none);
  await advance("20m");

  expect(thrown).toEqual([
    `TypeError: check of the channel "push" has to answer { id, confirmation } for each message that it knows`,
  ]);
  expect((await explain(bob)).push).toBe("delivered id of bob one");
  expect((await explain(ann)).push).toBe("submitted id of ann one");
});

test("the provider gave no id: there is nothing to ask, and you hear about it", async () => {
  const { call, advance, asked, thrown } = startReceipts({ isNameless: true });

  await call(one, none);
  await advance("2d");

  expect(asked).toEqual([]);
  expect(thrown).toEqual([
    'TypeError: send of the channel "push" answered without an id, so nobody can find out later what became of it',
  ]);
});

test("two servers: only one of them asks", async () => {
  const { call, advance, other, answerWith, asked } = startReceipts();

  answerWith(async () => []);
  await call(one, none);
  await advance("15m");
  asked.length = 0;
  await Promise.all([advance("15m"), other.advance("0m")]);

  expect(asked).toHaveLength(1);
});

test("nobody can ask about more than a hundred at once", async () => {
  const { call, advance, asked } = startReceipts({ isMany: true });

  for (let n = 1; n <= 150; n += 1) {
    await call({ to: bob, n }, none);
  }

  await advance("20m");

  expect(asked.map(({ ids }) => ids.length)).toEqual([100, 50]);
});

test("in the tests of an app nobody asks a provider", async () => {
  const { call, advance, asked, explain } = startReceipts({ isLive: false });

  await call(one, none);
  await advance("2d");

  expect(asked).toEqual([]);
  expect((await explain()).push).toMatch(/^submitted/);
});

test("somebody is forgotten before the provider was asked: nobody asks", async () => {
  const { call, advance, person, asked } = startReceipts();

  await call(one, none);
  await advance("10m");
  await person({ user: bob }).forget();
  await advance("1d");

  expect(asked).toEqual([]);
});
