import { HANDS } from "src/engine/HANDS";
import { accept, startMailing } from "src/laws/mailing.fixture";
import { none } from "src/laws/people.fixture";
import { createSignal } from "src/laws/signal.fixture";
import { waitFor } from "src/laws/waitFor.fixture";
import { expect, test } from "vitest";

type Mailing = ReturnType<typeof startMailing>;

/** One letter to everybody, in one call. */
const writeToAll = ({ letter, everybody }: Mailing) =>
  letter({ to: everybody, n: 1 }, none);

/** What each request was, with everybody in it in their order. The batch first. */
const listRequests = ({ requests }: Mailing) =>
  requests
    .map(({ type, letters }) => `${type} ${[...letters].sort().join()}`)
    .sort((one, other) => other.localeCompare(one));

/** What became of everybody in the end. */
const listEnds = ({ everybody, explain }: Mailing) =>
  Promise.all(everybody.map(async ({ id }) => (await explain(id)).at(-1)));

const allButP2 = ({ address }: { address: string }) => address !== "p2";

test("one of them does not fit into a batch: it goes alone, and the others still go together", async () => {
  const mailing = startMailing({ people: 4, fits: allButP2 });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(listRequests(mailing)).toEqual([
    "batch p1: Hello,p3: Hello,p4: Hello",
    "alone p2: Hello",
  ]);
  expect(new Set(await listEnds(mailing))).toEqual(new Set(["submitted"]));
  expect(mailing.thrown).toEqual([]);
});

test("two of three do not fit: a batch of one is none, so all of them go alone", async () => {
  const mailing = startMailing({ fits: ({ address }) => address === "p2" });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(listRequests(mailing).sort()).toEqual([
    "alone p1: Hello",
    "alone p2: Hello",
    "alone p3: Hello",
  ]);
});

test("the connection breaks for the one that goes alone: nobody asks again about the others", async () => {
  const mailing = startMailing({
    fits: allButP2,
    answer: async ({ type, letters }, count) => {
      if (type === "alone" && count < 3) {
        return "taken";
      }

      return letters.map(accept);
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("1h");

  expect(listRequests(mailing)).toEqual([
    "batch p1: Hello,p3: Hello",
    "alone p2: Hello",
    "alone p2: Hello",
  ]);

  const keys = mailing.requests.map(({ key }) => key);

  expect(new Set(keys).size).toBe(2);
  expect(mailing.wrong).toEqual([]);
  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "submitted",
    "submitted",
  ]);
});

test("the connection breaks for the batch: nobody asks again about the one that went alone", async () => {
  const mailing = startMailing({
    fits: allButP2,
    answer: async ({ type, minute, letters }) => {
      if (type === "batch" && minute === 0) {
        return "lost";
      }

      return letters.map(accept);
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("1h");

  expect(listRequests(mailing)).toEqual([
    "batch p1: Hello,p3: Hello",
    "batch p1: Hello,p3: Hello",
    "alone p2: Hello",
  ]);
});

test("whoever goes alone is slow, and all hands are full of them: the others do not wait for that", async () => {
  const answered = createSignal();

  const mailing = startMailing({
    people: 100,
    fits: ({ address }) => /[02468]$/.test(address),
    answer: async ({ type, letters }) => {
      if (type === "alone") {
        await answered.given;
      }

      return letters.map(accept);
    },
  });

  await writeToAll(mailing);

  const working = mailing.web.advance("0m");

  await waitFor(() =>
    expect(mailing.requests.map(({ type }) => type)).toContain("batch"),
  );

  answered.give();
  await working;

  expect(Object.values(mailing.arrived())).toEqual(
    mailing.everybody.map(() => 1),
  );
}, 10_000);

test("whoever goes alone is a request, and counts for the speed of the channel", async () => {
  const mailing = startMailing({ rate: "1/min", fits: allButP2 });

  await writeToAll(mailing);
  await mailing.web.advance("0m");
  await mailing.letter({ to: mailing.everybody.slice(0, 1), n: 2 }, none);
  await mailing.web.advance("5m");

  const requests = mailing.requests.map(
    ({ type, letters, minute }) => `${minute}: ${type} ${letters.length}`,
  );

  // The first two leave at the same moment, so either can be the first.
  expect(requests.sort()).toEqual(["0: alone 1", "0: batch 2", "2: alone 1"]);
});

test("a lot of them do not fit: nobody is asked about long before it goes, or its time would run out", async () => {
  let waiting = 0;
  let most = 0;

  const mailing = startMailing({
    people: 200,
    fits: () => false,
    check: async () => {
      waiting += 1;
      most = Math.max(most, waiting);

      return true;
    },
    answer: async ({ letters }) => {
      waiting -= letters.length;

      return letters.map(accept);
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(Object.values(mailing.arrived())).toHaveLength(200);
  // Four times at once, and each has all hands full, and all hands full waiting.
  expect(most).toBeLessThanOrEqual(4 * 2 * HANDS);
});

test("nobody can say if it fits: it goes alone, because that is always right, and the app hears why", async () => {
  const mailing = startMailing({
    fits: ({ address }) => {
      if (address === "p2") {
        throw new Error("No attachments");
      }

      return true;
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(listRequests(mailing)).toEqual([
    "batch p1: Hello,p3: Hello",
    "alone p2: Hello",
  ]);
  expect(mailing.thrown).toEqual(["p2 Error: No attachments"]);
});

test("it is asked about exactly what goes out, also if that is sealed", async () => {
  const asked: string[] = [];

  const mailing = startMailing({
    fits: ({ address, content }) => {
      asked.push(`${address}: ${content.title}`);

      return true;
    },
  });

  await mailing.hidden(
    { to: mailing.everybody.slice(0, 2), word: "sesame" },
    none,
  );
  await mailing.web.advance("0m");

  expect(asked.sort()).toEqual(["p1: sesame", "p2: sesame"]);
  expect(listRequests(mailing)).toEqual(["batch p1: sesame,p2: sesame"]);
});
