import { none } from "src/laws/people.fixture";
import { bob, startPhones, toPerson } from "src/laws/phones.fixture";
import { standStill } from "src/laws/standStill.fixture";
import type { Answer } from "src/types/Answer";
import type { Confirmation } from "src/types/Confirmation";
import { expect, test } from "vitest";

const one = { to: bob, n: 1 };
const gone: Answer = { status: "rejected", reason: "address-gone" };
const refused: Answer = { status: "rejected", reason: "refused" };
const unwanted: Answer = { status: "rejected", reason: "unwanted" };
const works: Answer = { status: "submitted" };
const busy: Answer = { status: "busy" };

/** What the app hears about these phones of Bob. */
const listDead = (...tokens: string[]) =>
  tokens.map((token) => ({
    to: { who: "user", ...bob },
    channel: "push",
    address: { token },
  }));

test("every phone rings once, and it is one message", async () => {
  const { call, advance, arrived, requests, explain } = startPhones();

  await call(one, none);
  await advance("1m");

  expect(requests.map(({ tokens }) => tokens)).toEqual([["one"], ["two"]]);
  expect(arrived).toEqual(["one", "two"]);
  expect((await explain()).push).toEqual(["pending", "submitted id of one"]);
});

test("the app has the same phone twice: it rings once", async () => {
  const { call, advance, arrived } = startPhones({
    tokens: ["one", "two", "one"],
  });

  await call(one, none);
  await advance("1m");

  expect(arrived).toEqual(["one", "two"]);
});

test("one phone is dead and another one rings: it was sent, and only the dead one is reported", async () => {
  const { call, advance, arrived, answerWith, dead, explain } = startPhones();

  answerWith({ one: gone });
  await call(one, none);
  await advance("1m");

  expect(arrived).toEqual(["two"]);
  expect(dead).toEqual(listDead("one"));
  expect(await explain()).toEqual({
    push: ["pending", "submitted id of two"],
    sms: ["pending", "skipped not-needed"],
  });
});

test("every phone is dead: it failed, all of them are reported, and the sms goes out", async () => {
  const { call, advance, answerWith, dead, explain } = startPhones();

  answerWith({}, gone);
  await call(one, none);
  await advance("1m");

  expect(dead).toEqual(listDead("one", "two"));
  expect(await explain()).toEqual({
    push: ["pending", "failed address-gone"],
    sms: ["pending", "submitted"],
  });
});

test("one phone is dead and the other one was refused: the address is not to blame", async () => {
  const { call, advance, answerWith, dead, explain } = startPhones();

  answerWith({ one: gone }, refused);
  await call(one, none);
  await advance("1m");

  expect(dead).toEqual(listDead("one"));
  expect((await explain()).push).toEqual(["pending", "failed refused"]);
});

test("one phone rings and the other one was busy: nobody is rung twice for that", async () => {
  const { call, advance, arrived, answerWith, explain } = startPhones();

  answerWith({ one: busy });
  await call(one, none);
  await advance("2h");

  expect(arrived).toEqual(["two"]);
  expect((await explain()).push).toEqual(["pending", "submitted id of two"]);
});

test("one phone is dead and the other one was busy: only the one that is left is asked again", async () => {
  const phones = startPhones({
    gone: async () => phones.setTokens(["two"]),
  });

  phones.answerWith({ one: gone }, busy);
  await phones.call(one, none);
  await phones.advance("0m");
  phones.answerWith({});
  await phones.advance("2m");

  expect(phones.dead).toEqual(listDead("one"));
  expect(phones.requests.map(({ tokens }) => tokens)).toEqual([
    ["one"],
    ["two"],
    ["two"],
  ]);
  expect(phones.arrived).toEqual(["two"]);
});

test("nobody knows about one phone, and the other one rings: it was sent, and nothing is repeated", async () => {
  const { call, advance, arrived, answerWith, requests, explain, thrown } =
    startPhones({ idempotent: "1d" });

  answerWith({ one: "taken" });
  await call(one, none);
  await advance("2h");

  expect(requests).toHaveLength(2);
  expect(arrived).toEqual(["one", "two"]);
  expect(thrown).toEqual(["Error: The connection broke for one"]);
  expect((await explain()).push).toEqual(["pending", "submitted id of two"]);
});

test("nobody knows about any phone: exactly the same goes out again, and every phone rings once", async () => {
  const phones = startPhones({ idempotent: "1d" });

  phones.answerWith({ one: "taken" }, "lost");
  await phones.call(one, none);
  await phones.advance("0m");
  phones.answerWith({});
  // A new phone is not a part of the old request.
  phones.setTokens(["two", "three"]);
  await phones.advance("2h");

  expect(phones.requests.map(({ tokens }) => tokens)).toEqual([
    ["one"],
    ["two"],
    ["one"],
    ["two"],
  ]);
  expect(phones.arrived).toEqual(["one", "two"]);
});

test("one phone was busy, and nobody knows about the other one: exactly the same goes out again", async () => {
  const phones = startPhones({ idempotent: "1d" });

  phones.answerWith({ one: { status: "busy" }, two: "taken" });
  await phones.call(one, none);
  await phones.advance("0m");
  phones.answerWith({});
  await phones.advance("2h");

  expect(phones.requests).toHaveLength(4);
  expect(phones.arrived).toEqual(["two", "one"]);
});

test("one phone was busy, nobody knows about the other one, and the provider remembers nothing: it is not sent again", async () => {
  const { call, advance, answerWith, requests, explain } = startPhones();

  answerWith({ one: { status: "busy" }, two: "taken" });
  await call(one, none);
  await advance("2h");

  expect(requests).toHaveLength(2);
  expect((await explain()).push).toEqual(["pending", "indeterminate crashed"]);
});

test("nobody knows about one phone, the other one is dead, and the provider remembers nothing: it is not sent again", async () => {
  const { call, advance, answerWith, requests, dead, explain } = startPhones();

  answerWith({ one: "lost" }, gone);
  await call(one, none);
  await advance("2h");

  expect(requests).toHaveLength(2);
  expect(dead).toEqual(listDead("two"));
  expect((await explain()).push).toEqual(["pending", "indeterminate crashed"]);
});

test("one phone never gets an answer: the other one counts", async () => {
  const { call, advance, answerWith, explain } = startPhones({ patience: 50 });

  answerWith({ one: () => new Promise<Answer>(() => {}) });
  await call(one, none);
  await advance("1m");

  expect((await explain()).push).toEqual(["pending", "submitted id of two"]);
});

test("the app fails to delete a dead one: that is heard, and changes nothing", async () => {
  const { call, advance, answerWith, dead, explain, thrown } = startPhones({
    gone: async () => {
      throw new Error("The database is away");
    },
  });

  answerWith({}, gone);
  await call(one, none);
  await advance("1m");

  expect(dead).toEqual(listDead("one", "two"));
  expect(thrown).toEqual([
    "Error: The database is away",
    "Error: The database is away",
  ]);
  expect((await explain()).push).toEqual(["pending", "failed address-gone"]);
});

test("the app never comes back from deleting a dead one: the others go on", async () => {
  const { call, advance, answerWith, explain, thrown } = startPhones({
    patience: 50,
    gone: async () => new Promise(() => {}),
  });

  answerWith({}, gone);
  await call(one, none);
  await advance("1m");

  expect(thrown).toHaveLength(2);
  expect((await explain()).sms).toEqual(["pending", "submitted"]);
});

test("the app deletes a dead one with a method of the person: it still knows whose it is", async () => {
  const people: string[] = [];

  const { call, advance, answerWith, thrown } = startPhones({
    gone: async (_, person) => {
      people.push(person);
    },
  });

  answerWith({ one: gone });
  await call(one, none);
  await advance("1m");

  expect(thrown).toEqual([]);
  expect(people).toEqual(["bob"]);
});

test("the app has deleted a dead one already: it hears nothing", async () => {
  const phones = startPhones();

  phones.answerWith({
    one: async () => {
      phones.setTokens(["two"]);

      return gone;
    },
  });
  await phones.call(one, none);
  await phones.advance("1m");

  expect(phones.dead).toEqual([]);
});

test("a webhook says later that one phone is dead: another one rang, so it was sent", async () => {
  const { call, advance, confirm, dead, explain } = startPhones();

  await call(one, none);
  await advance("1m");
  await confirm.push({ id: "id of two" }, { status: "address-gone" });
  await advance("1m");

  expect(dead).toEqual(listDead("two"));
  expect(await explain()).toEqual({
    push: ["pending", "submitted id of one"],
    sms: ["pending", "skipped not-needed"],
  });
});

test("webhooks say one after the other that every phone is dead: it failed, and the sms goes out", async () => {
  const { call, advance, confirm, dead, explain } = startPhones();

  await call(one, none);
  await advance("1m");
  await confirm.push({ id: "id of one" }, { status: "address-gone" });
  await confirm.push({ id: "id of two" }, { status: "address-gone" });
  await advance("1m");

  expect(dead).toEqual(listDead("one", "two"));
  expect(await explain()).toEqual({
    push: ["pending", "submitted id of one", "failed address-gone"],
    sms: ["pending", "skipped not-needed", "pending", "submitted"],
  });
});

test("a webhook says that one phone is dead, and nobody knows about the other one: that is no failure, because it may have arrived", async () => {
  const phones = startPhones();

  phones.answerWith({ one: "taken" });
  await phones.call(one, none);
  await phones.advance("0m");
  await phones.confirm.push({ id: "id of two" }, { status: "address-gone" });
  await phones.advance("1h");

  expect(phones.arrived).toEqual(["one", "two"]);
  expect(phones.dead).toEqual(listDead("two"));
  expect(await phones.explain()).toEqual({
    push: ["pending", "submitted id of two"],
    sms: ["pending", "skipped not-needed"],
  });
});

test("one phone bounced for good, whatever comes after that, and the other one was refused: it failed", async () => {
  const { call, advance, confirm, explain } = startPhones();

  await call(one, none);
  await advance("1m");
  await confirm.push({ id: "id of one" }, { status: "address-gone" });
  await confirm.push({ id: "id of one" }, { status: "delivered" });
  await confirm.push({ id: "id of two" }, { status: "refused" });

  expect((await explain()).push).toEqual([
    "pending",
    "submitted id of one",
    "failed refused",
  ]);
});

test("it arrived on one phone: a bounce of the other one does not undo that", async () => {
  const { call, advance, confirm, dead, explain } = startPhones();

  await call(one, none);
  await advance("1m");
  await confirm.push({ id: "id of two" }, { status: "delivered" });
  await confirm.push({ id: "id of one" }, { status: "address-gone" });

  expect(dead).toEqual(listDead("one"));
  expect((await explain()).push).toEqual([
    "pending",
    "submitted id of one",
    "delivered id of two",
  ]);
});

test("it arrived on one phone, and then that one bounced: nobody knows more than that it was sent, in whatever order this came", async () => {
  const readAfter = async (statuses: ("delivered" | "refused")[]) => {
    const { call, advance, confirm, explain } = startPhones();

    await call(one, none);
    await advance("0m");

    for (const status of statuses) {
      await confirm.push({ id: "id of one" }, { status });
    }

    const { push, sms } = await explain();

    return [push.at(-1), sms.at(-1)];
  };

  const expected = ["submitted id of one", "skipped not-needed"];

  expect(await readAfter(["refused", "delivered"])).toEqual(expected);
  expect(await readAfter(["delivered", "refused"])).toEqual(expected);
});

test("it arrived on both phones: that is one outcome", async () => {
  const { call, advance, confirm, explain } = startPhones();

  await call(one, none);
  await advance("1m");
  await confirm.push({ id: "id of two" }, { status: "delivered" });
  await confirm.push({ id: "id of one" }, { status: "delivered" });

  expect((await explain()).push).toEqual([
    "pending",
    "submitted id of one",
    "delivered id of two",
  ]);
});

test("somebody complains on one phone: that counts for all of them", async () => {
  const { call, advance, confirm, arrived, explain } = startPhones();

  await call(one, none);
  await advance("1m");
  await confirm.push({ id: "id of one" }, { status: "complained" });
  await confirm.push({ id: "id of two" }, { status: "delivered" });
  await call({ to: bob, n: 2 }, none);
  await advance("1m");

  expect(arrived).toEqual(["one", "two"]);
  expect((await explain()).push).toEqual([
    "pending",
    "submitted id of one",
    "failed complained",
  ]);
});

test.each<{
  name: string;
  other: Answer;
  words: Confirmation["status"][];
  isOn: boolean;
}>([
  { name: "is silent", other: works, words: [], isOn: true },
  { name: "got it", other: works, words: ["delivered"], isOn: true },
  { name: "was refused", other: refused, words: [], isOn: true },
  { name: "is dead", other: gone, words: [], isOn: false },
  { name: "died", other: works, words: ["address-gone"], isOn: false },
  { name: "said so at once", other: unwanted, words: [], isOn: false },
  { name: "says so as well", other: works, words: ["unwanted"], isOn: false },
  {
    name: "bounced, and complained after that",
    other: works,
    words: ["refused", "complained"],
    isOn: false,
  },
])(
  "the provider says later that nothing arrived, because they wanted no more of it, and the other phone $name: the next push leaves, $isOn",
  async ({ other, words, isOn }) => {
    const { call, advance, answerWith, confirm, requests, explain } =
      startPhones();

    answerWith({ two: other });
    await call(one, none);
    await advance("1m");

    for (const status of words) {
      await confirm.push({ id: "id of two" }, { status });
    }

    await confirm.push({ id: "id of one" }, { status: "unwanted" });
    answerWith({});
    await call({ to: bob, n: 2 }, none);
    await advance("1m");

    expect(requests).toHaveLength(isOn ? 4 : 2);
    expect((await explain(bob, 2)).push.at(-1)).toBe(
      isOn ? "submitted id of one" : "dropped preferences",
    );
  },
);

test("the provider says at once that they wanted no more of it: explain says so, the sms goes out, and the next push does not even try", async () => {
  const { call, advance, answerWith, dead, requests, explain } = startPhones();

  answerWith({}, unwanted);
  await call(one, none);
  await advance("1m");
  await call({ to: bob, n: 2 }, none);
  await advance("1m");

  expect(requests).toHaveLength(2);
  expect(dead).toEqual([]);
  expect(await explain()).toEqual({
    push: ["pending", "failed unwanted"],
    sms: ["pending", "submitted"],
  });
  expect(await explain(bob, 2)).toEqual({
    push: ["pending", "dropped preferences"],
    sms: ["pending", "submitted"],
  });
});

test("they want no more of it on one phone, and the other one is dead: nothing is left to ring, so it is switched off", async () => {
  const { call, advance, answerWith, dead, requests, explain } = startPhones();

  answerWith({ one: gone }, unwanted);
  await call(one, none);
  await advance("1m");
  await call({ to: bob, n: 2 }, none);
  await advance("1m");

  expect(requests).toHaveLength(2);
  expect(dead).toEqual(listDead("one"));
  expect((await explain()).push.at(-1)).toBe("failed unwanted");
  expect((await explain(bob, 2)).push.at(-1)).toBe("dropped preferences");
});

test.each([
  { other: "rings", answer: works, end: "submitted id of two" },
  { other: "was refused", answer: refused, end: "failed refused" },
  { other: "gives no answer", answer: "taken", end: "indeterminate crashed" },
] satisfies { other: string; answer: Answer | "taken"; end: string }[])(
  "they want no more of it on one phone, and the other one $other: nobody loses the next message because of that",
  async ({ answer, end }) => {
    const { call, advance, answerWith, requests, explain } = startPhones();

    answerWith({ one: unwanted }, answer);
    await call(one, none);
    await advance("1m");
    await call({ to: bob, n: 2 }, none);
    await advance("1m");

    expect(requests).toHaveLength(4);
    expect((await explain()).push.at(-1)).toBe(end);
    expect((await explain(bob, 2)).push.at(-1)).toBe(end);
  },
);

test("every phone is dead, and nobody said that they want no more of it: a new phone rings", async () => {
  const { call, advance, answerWith, setTokens, arrived } = startPhones();

  answerWith({ one: gone, two: gone });
  await call(one, none);
  await advance("1m");
  setTokens(["three"]);
  await call({ to: bob, n: 2 }, none);
  await advance("1m");

  expect(arrived).toEqual(["three"]);
});

test("they wanted no more of it, and then they want it again: it is tried again, and the next no counts again", async () => {
  const { call, advance, answerWith, notify, requests, explain } =
    startPhones();

  const want = () =>
    notify.a.call.prefer({ to: bob, channels: { push: true } });

  answerWith({}, unwanted);
  await call(one, none);
  await advance("1m");
  await want();
  await call({ to: bob, n: 2 }, none);
  await advance("1m");
  await call({ to: bob, n: 3 }, none);
  await advance("1m");

  expect(requests).toHaveLength(4);
  expect((await explain(bob, 3)).push.at(-1)).toBe("dropped preferences");

  answerWith({});
  await want();
  await call({ to: bob, n: 4 }, none);
  await advance("1m");

  expect((await explain(bob, 4)).push.at(-1)).toBe("submitted id of one");
});

test("a batch: one phone of somebody does not fit, so both of theirs go alone, because nobody is split", async () => {
  const names = ["ann", "bob", "eve"];

  const phones = startPhones({
    names,
    batch: 10,
    fits: (token) => token !== "bob two",
  });

  await phones.call({ to: names.map(toPerson), n: 1 }, none);
  await phones.advance("1m");

  const requests = phones
    .listRequests()
    .map((tokens) => [...tokens].sort().join())
    .sort();

  expect(requests).toEqual([
    "ann one,ann two,eve one,eve two",
    "bob one",
    "bob two",
  ]);
  expect(phones.arrived).toHaveLength(6);
});

test("a batch: every phone is a message of its own, nobody is split, and every answer finds its person", async () => {
  const names = ["ann", "bob", "eve"];
  const phones = startPhones({ names, batch: 4 });
  const [ann, , eve] = names.map(toPerson);

  phones.answerWith({ "ann one": gone });
  await phones.call({ to: names.map(toPerson), n: 1 }, none);
  await phones.advance("1m");

  // Whoever is the last does not fit in any more, so theirs are two requests.
  const requests = phones.listRequests();
  const together = requests.find((pushes) => pushes.length === 4) ?? [];
  const aboard = names.filter((name) => together.includes(`${name} one`));

  expect(requests.map((pushes) => pushes.length).sort()).toEqual([1, 1, 4]);
  expect(aboard).toHaveLength(2);
  expect([...together].sort()).toEqual(
    aboard.flatMap((name) => [`${name} one`, `${name} two`]),
  );
  expect(requests.flat().sort()).toEqual(
    names.flatMap((name) => [`${name} one`, `${name} two`]),
  );
  expect(phones.arrived).toHaveLength(5);
  expect(phones.dead).toEqual([
    {
      to: { who: "user", ...ann },
      channel: "push",
      address: { token: "ann one" },
    },
  ]);
  expect((await phones.explain(ann)).push).toEqual([
    "pending",
    "submitted id of ann two",
  ]);
  expect((await phones.explain(eve)).push).toEqual([
    "pending",
    "submitted id of eve one",
  ]);
});

test("a batch that nobody heard back from: exactly the same goes out again, for every phone", async () => {
  const names = ["ann", "bob"];
  const phones = startPhones({ names, batch: 10, idempotent: "1d" });

  phones.answerWith({}, "taken");
  await phones.call({ to: names.map(toPerson), n: 1 }, none);
  await phones.advance("0m");
  phones.answerWith({ "ann one": gone });
  phones.setTokens(["three"]);
  await phones.advance("2h");

  const [first = [], ...again] = phones.requests.map(({ tokens }) => tokens);

  expect(again).toEqual([first]);
  expect([...first].sort()).toEqual([
    "ann one",
    "ann two",
    "bob one",
    "bob two",
  ]);
  expect(phones.arrived).toEqual(first);
});

test("somebody has more phones than a batch has seats: they go alone, and the others together", async () => {
  const names = ["ann", "bob", "eve"];

  const phones = startPhones({ names, tokens: ["one"], batch: 3 });

  phones.setTokens(["one", "two", "three", "four"], "bob");
  await phones.call({ to: names.map(toPerson), n: 1 }, none);
  await phones.advance("1m");

  expect(phones.listRequests()).toEqual([
    ["ann one", "eve one"],
    ["bob four"],
    ["bob one"],
    ["bob three"],
    ["bob two"],
  ]);
});

test("a channel takes one request a second: every phone counts", async () => {
  const names = ["ann", "bob"];
  const phones = startPhones({ names, rate: "1/min" });

  await phones.call({ to: names.map(toPerson), n: 1 }, none);
  await phones.advance("10m");

  expect(phones.requests.map(({ minute }) => minute)).toEqual([0, 0, 2, 2]);
});

test("every phone is asked again after a doubt: each of them counts again", async () => {
  const { call, advance, answerWith, requests } = startPhones({
    tokens: ["one", "two", "three"],
    rate: "1/min",
    idempotent: "1d",
  });

  const listMinutes = () => requests.map(({ minute }) => minute);

  answerWith({}, "lost");
  await call(one, none);
  await advance("0m");
  answerWith({});
  await advance("3m");
  await call({ to: bob, n: 2 }, none);
  await advance("10m");

  expect(listMinutes()).toEqual([0, 0, 0, 3, 3, 3, 6, 6, 6]);
});

test("somebody sees it right before every phone is asked again: nothing goes out any more", async () => {
  let statement = 0;
  let hasSlept = true;
  let early = 0;

  while (hasSlept) {
    const { call, advance, answerWith, requests, nap } = startPhones({
      rate: "1/min",
      idempotent: "1d",
    });

    statement += 1;
    answerWith({}, "lost");
    await call(one, none);
    await advance("0m");
    nap.plan(statement);

    const working = advance("2m");

    await standStill();
    hasSlept = nap.isAsleep;

    let isSeen = false;

    const seeing = call.seen(one).then(() => {
      isSeen = true;
    });

    await standStill();

    const isEarly = isSeen && requests.length === 2;

    nap.end();
    await Promise.all([working, seeing]);

    if (isEarly) {
      early += 1;
      expect(requests, `before statement ${statement}`).toHaveLength(2);
    }
  }

  expect(early).toBeGreaterThan(5);
});

test("a test sees what every phone got, and one trouble is for one phone", async () => {
  const { call, advance, outbox, next, dead } = startPhones({ isLive: false });

  next.push("address-gone");
  await call(one, none);
  await advance("1m");

  expect(outbox.push.map(({ address }) => address)).toEqual([{ token: "two" }]);
  expect(dead).toEqual(listDead("one"));
});

test("the address leaves the database as soon as the outcome is known", async () => {
  const { call, advance, answerWith, readDeliveries } = startPhones({
    idempotent: "1d",
  });

  answerWith({}, "lost");
  await call(one, none);
  await advance("0m");

  expect(await readDeliveries()).toContain("token");

  answerWith({});
  await advance("2h");

  expect(await readDeliveries()).toContain("id of two");
  expect(await readDeliveries()).not.toContain("token");
});
