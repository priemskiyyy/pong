import { hashAddress } from "src/engine/values/hashAddress";
import { channel, memory, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { accept, second, startMailing } from "src/laws/mailing.fixture";
import { none } from "src/laws/people.fixture";
import { createSignal } from "src/laws/signal.fixture";
import { postPeople } from "src/laws/small.fixture";
import { standStill } from "src/laws/standStill.fixture";
import { waitFor } from "src/laws/waitFor.fixture";
import { UserId } from "src/sample/ids/UserId";
import type { Answer } from "src/types/Answer";
import { expect, test } from "vitest";
import { z } from "zod";

type Mailing = ReturnType<typeof startMailing>;

/** One letter to everybody, in one call. */
const writeToAll = ({ letter, everybody }: Mailing) =>
  letter({ to: everybody, n: 1 }, none);

/** What each request had in it, whoever was ready first. */
const listLetters = ({ requests }: Mailing) =>
  requests.map(({ letters }) => [...letters].sort());

/** Half a minute at a time. A law that waits for ever says nothing. */
const advanceUntil = async (
  { advance }: Mailing["web"],
  isReached: () => boolean,
) => {
  for (let step = 0; step < 100; step += 1) {
    if (isReached()) {
      return;
    }

    await advance("30s");
  }

  throw new Error("It did not happen within 50 minutes");
};

/** What became of everybody in the end. */
const listEnds = async (
  { everybody, explain }: Mailing,
  which?: "letter" | "hidden",
) => {
  const outcomes = await Promise.all(
    everybody.map(({ id }) => explain(id, which)),
  );

  return outcomes.map((all) => all.at(-1));
};

/** The provider has the letter of p1, and is busy for everybody else. They can stand in any order. */
const acceptFirst = (letter: string): Answer => {
  if (letter.startsWith("p1")) {
    return accept();
  }

  return { status: "busy" };
};

/** The provider has the letter of p2, and is busy for p1. */
const acceptSecond = (letter: string): Answer => {
  if (letter.startsWith("p2")) {
    return accept();
  }

  return { status: "busy" };
};

/** The provider does not want the letter of p1, and the connection broke for p2. */
const refuseFirst = (letter: string): Answer | Error => {
  if (letter.startsWith("p1")) {
    return { status: "rejected", reason: "refused" };
  }

  return new Error("The connection broke");
};

const DAY = 24 * 60;

const once = {
  "p1: Hello": 1,
  "p2: Hello": 1,
  "p3: Hello": 1,
};

test("a lot is due: it goes out in as few requests as the provider allows, and everybody hears what became of their own", async () => {
  const mailing = startMailing({ people: 7, max: 3 });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(mailing.requests.map(({ letters }) => letters.length)).toEqual([
    3, 3, 1,
  ]);
  expect(new Set(mailing.requests.map(({ key }) => key)).size).toBe(3);
  expect(Object.values(mailing.arrived())).toEqual([1, 1, 1, 1, 1, 1, 1]);
  expect(new Set(await listEnds(mailing))).toEqual(new Set(["submitted"]));
});

test("only one is due: it goes out alone", async () => {
  const mailing = startMailing({ people: 1 });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(mailing.requests.map(({ type }) => type)).toEqual(["alone"]);
});

test("a code never waits for others, so it goes out alone", async () => {
  const mailing = startMailing();

  await writeToAll(mailing);
  await mailing.code({ to: mailing.everybody, n: 1 }, none);
  await mailing.web.advance("0m");

  expect(mailing.requests.map(({ type }) => type)).toEqual([
    "alone",
    "alone",
    "alone",
    "batch",
  ]);
});

test("the provider refuses one of them: only that one fails, and one that is too much comes later with a new key", async () => {
  const mailing = startMailing({
    answer: async ({ letters }, count) => {
      if (count > 1) {
        return letters.map(accept);
      }

      return letters.map((letter): Answer => {
        if (letter.startsWith("p2")) {
          return { status: "rejected", reason: "address-gone" };
        }

        if (letter.startsWith("p3")) {
          return { status: "busy", after: "1m" };
        }

        return { status: "submitted" };
      });
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("5m");

  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "failed address-gone",
    "submitted",
  ]);
  expect(mailing.requests.map(({ letters }) => letters.length)).toEqual([3, 1]);
  expect(mailing.arrived()).toEqual({ "p1: Hello": 1, "p3: Hello": 1 });
  expect(mailing.wrong).toEqual([]);
});

test("the provider says that one of them wanted no more of it: only for that one, nothing leaves any more", async () => {
  const mailing = startMailing({
    answer: async ({ letters }) =>
      letters.map((letter): Answer => {
        if (letter.startsWith("p2")) {
          return { status: "rejected", reason: "unwanted" };
        }

        return accept();
      }),
  });

  await writeToAll(mailing);
  await mailing.web.advance("1m");

  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "failed unwanted",
    "submitted",
  ]);

  await mailing.letter({ to: mailing.everybody, n: 2 }, none);
  await mailing.web.advance("1m");

  expect(listLetters(mailing)).toEqual([
    ["p1: Hello", "p2: Hello", "p3: Hello"],
    ["p1: Hello", "p3: Hello"],
  ]);
});

test.each([
  { people: 1, type: "alone" },
  { people: 3, type: "batch" },
])(
  "they wanted no more of it, and the database is away before that is written down: a plugin still hears what was dropped, sent as: $type",
  async ({ people, type }) => {
    const mailing = startMailing({
      people,
      check: async (_, n) => n !== 1,
      answer: async ({ letters }) =>
        letters.map((): Answer => ({
          status: "rejected",
          reason: "unwanted",
        })),
    });

    await mailing.chat({ to: mailing.everybody, n: 1 }, none);
    await mailing.chat({ to: mailing.everybody, n: 2 }, none);
    mailing.fail("write a preference", 1);

    await expect(mailing.worker.advance("0m")).rejects.toThrow("away");

    expect(mailing.requests.map((request) => request.type)).toEqual([type]);
    expect(mailing.heard.filter((one) => one.endsWith("dropped"))).toHaveLength(
      people,
    );
  },
);

test("nobody knows if it arrived: exactly the same request goes out again, whatever has changed since", async () => {
  const mailing = startMailing({
    answer: async ({ letters }, count) => {
      if (count <= 2) {
        return "taken";
      }

      return letters.map(accept);
    },
  });

  const { letter, everybody, requests, web } = mailing;

  await writeToAll(mailing);
  await web.advance("0m");
  mailing.rename("Something else");
  await letter({ to: everybody, n: 2 }, none);
  await letter.cancel({ n: 1, to: second });
  await web.advance("1h");

  const same = requests.filter(({ key }) => key === requests[0]?.key);

  expect(same.map(({ letters }) => letters)).toEqual([
    requests[0]?.letters,
    requests[0]?.letters,
  ]);
  expect(mailing.wrong).toEqual([]);
  expect(mailing.arrived()).toMatchObject(once);
  expect(new Set(await listEnds(mailing))).toEqual(new Set(["submitted"]));
});

test("nobody ever hears back: it is asked again as long as the provider knows the key, and then nobody knows", async () => {
  const mailing = startMailing({
    idempotent: "10m",
    answer: async () => "taken",
  });

  await writeToAll(mailing);
  await mailing.web.advance("3d");

  expect(mailing.requests.map(({ minute }) => minute)).toEqual([
    0, 0.5, 1.5, 3.5, 7.5,
  ]);
  expect(new Set(mailing.requests.map(({ key }) => key)).size).toBe(1);
  expect(await listEnds(mailing)).toEqual([
    "indeterminate crashed",
    "indeterminate crashed",
    "indeterminate crashed",
  ]);
});

test("no worker was there until the provider has forgotten the key: nobody asks again", async () => {
  const mailing = startMailing({ answer: async () => "taken" });
  const { web, clock, requests } = mailing;

  await writeToAll(mailing);
  await web.advance("0m");
  clock.moveTo(clock.now() + 25 * 60 * 60_000);
  await web.advance("0m");

  expect(requests).toHaveLength(1);
  expect(await listEnds(mailing)).toEqual([
    "indeterminate crashed",
    "indeterminate crashed",
    "indeterminate crashed",
  ]);
});

test("one of them expires: it is not sent any more, so the whole batch is not", async () => {
  const mailing = startMailing({
    rate: "1/min",
    expires: "2m",
    answer: async ({ letters }, count) => {
      if (count === 1) {
        return letters.map(accept);
      }

      return "taken";
    },
  });

  const { letter, web, requests, everybody } = mailing;

  // Both wait for the speed of the channel, and one of them has waited longer.
  await letter({ to: everybody.slice(0, 1), n: 0 }, none);
  await web.advance("0m");
  await letter({ to: everybody.slice(1, 2), n: 1 }, none);
  await web.advance("48s");
  await letter({ to: everybody.slice(2), n: 1 }, none);
  await web.advance("1d");

  const { key } = requests.find(({ type }) => type === "batch") ?? {};
  const same = requests.filter((request) => request.key === key);

  expect(same.map(({ letters, minute }) => [letters.length, minute])).toEqual([
    [2, 1],
  ]);
});

test("busy after a doubt says nothing about the first time, so the same batch comes again", async () => {
  const mailing = startMailing({
    answer: async ({ letters }, count) => {
      if (count === 1) {
        return "taken";
      }

      if (count === 2) {
        return letters.map((): Answer => ({ status: "busy", after: "2m" }));
      }

      return letters.map(accept);
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("1h");

  expect(mailing.requests.map(({ minute }) => minute)).toEqual([0, 0.5, 2.5]);
  expect(new Set(mailing.requests.map(({ key }) => key)).size).toBe(1);
  expect(mailing.arrived()).toEqual(once);
});

test("after a doubt, the provider has the letter of one and is busy for the others: that one is not forgotten if it never answers again", async () => {
  const mailing = startMailing({
    answer: async ({ letters }, count) => {
      if (count !== 2) {
        return "lost";
      }

      return letters.map((letter) => {
        if (letter.startsWith("p1")) {
          return accept();
        }

        return { status: "busy" };
      });
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("2d");

  expect(mailing.arrived()).toEqual({ "p1: Hello": 1 });
  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "indeterminate crashed",
    "indeterminate crashed",
  ]);
});

test("after a doubt, the provider is busy for another one each time: it is over as soon as it has said something about everybody", async () => {
  const mailing = startMailing({
    people: 2,
    answer: async ({ letters }, count) => {
      if (count === 1) {
        return "lost";
      }

      return letters.map((_, index) => {
        if (index === count % 2) {
          return accept();
        }

        return { status: "busy" };
      });
    },
  });

  const { web, requests } = mailing;

  await writeToAll(mailing);
  await advanceUntil(web, () => requests.length === 3);

  // At once, not when it would have been asked again.
  expect(await listEnds(mailing)).toEqual(["submitted", "submitted"]);

  await web.advance("2d");

  expect(requests).toHaveLength(3);
});

test("after a doubt, the provider refuses one and is busy for the other: both go out again, and what it says then counts", async () => {
  const answers: { [count: number]: Answer[] } = {
    2: [{ status: "rejected", reason: "refused" }, { status: "busy" }],
    3: [accept(), accept()],
  };

  const mailing = startMailing({
    people: 2,
    answer: async (_, count) => answers[count] ?? "lost",
  });

  await writeToAll(mailing);
  await mailing.web.advance("2d");

  expect(mailing.requests).toHaveLength(3);
  expect(mailing.arrived()).toEqual({ "p1: Hello": 1, "p2: Hello": 1 });
  expect(await listEnds(mailing)).toEqual(["submitted", "submitted"]);
});

test("after a doubt, the provider has one letter, and later refuses the other one: it is over", async () => {
  const mailing = startMailing({
    people: 2,
    answer: async ({ letters }, count) => {
      if (count === 1) {
        return "lost";
      }

      if (count === 2) {
        return letters.map(acceptFirst);
      }

      return letters.map((letter): Answer => {
        if (letter.startsWith("p1")) {
          return { status: "busy" };
        }

        return { status: "rejected", reason: "refused" };
      });
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("2d");

  expect(mailing.requests).toHaveLength(3);
  expect(await listEnds(mailing)).toEqual(["submitted", "failed refused"]);
});

test("the provider has the letter of one, and the other one is cancelled while it is busy for them: nobody asks again", async () => {
  const mailing = startMailing({
    people: 2,
    answer: async ({ letters }, count) => {
      if (count === 1) {
        return "lost";
      }

      return letters.map(acceptFirst);
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("1m");
  await mailing.letter.cancel({ n: 1, to: second });
  await mailing.web.advance("2d");

  expect(mailing.requests).toHaveLength(2);
  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "indeterminate crashed",
  ]);
});

test("all of them are cancelled while nobody knows if it arrived: nobody asks again", async () => {
  const mailing = startMailing({ answer: async () => "lost" });
  const { web, letter, requests } = mailing;

  await writeToAll(mailing);
  await web.advance("0m");
  await letter.cancel({ n: 1 });
  await web.advance("1d");

  expect(requests).toHaveLength(1);
  expect(await listEnds(mailing)).toEqual([
    "indeterminate crashed",
    "indeterminate crashed",
    "indeterminate crashed",
  ]);
});

test("somebody is forgotten while nobody knows if it arrived: the batch cannot be repeated without them, so it never is", async () => {
  const mailing = startMailing({ answer: async () => "taken" });
  const { web, requests } = mailing;

  await writeToAll(mailing);
  await web.advance("0m");
  await web.person({ user: second }).forget();
  await web.advance("1d");

  expect(requests).toHaveLength(1);
  expect(await listEnds(mailing)).toEqual([
    "indeterminate crashed",
    undefined,
    "indeterminate crashed",
  ]);
  expect(await mailing.cleanUp()).toBe(0);
});

test("nobody remembers the batch any more: nobody knows, and it is never sent again", async () => {
  const answered = createSignal();

  const mailing = startMailing({
    answer: async () => {
      await answered.given;

      return "taken";
    },
  });

  const { worker, web, die, loseBatches, requests } = mailing;

  await writeToAll(mailing);

  const working = worker.advance("0m").catch(() => "dead");

  await waitFor(() => expect(requests).toHaveLength(1));
  die();
  answered.give();

  expect(await working).toBe("dead");

  await loseBatches();
  await web.advance("1d");

  expect(requests).toHaveLength(1);
  expect(await listEnds(mailing)).toEqual([
    "indeterminate crashed",
    "indeterminate crashed",
    "indeterminate crashed",
  ]);
});

test("the answer comes when everybody has given up: it is still written down", async () => {
  const answered = createSignal();

  const mailing = startMailing({
    idempotent: "never",
    answer: async ({ letters }) => {
      await answered.given;

      return letters.map((letter): Answer => {
        if (letter.startsWith("p2")) {
          return { status: "rejected", reason: "refused" };
        }

        return { status: "submitted" };
      });
    },
  });

  const { worker, web, requests } = mailing;

  await writeToAll(mailing);

  const working = worker.advance("0m");

  await waitFor(() => expect(requests).toHaveLength(1));
  await web.advance("2h");

  expect(await listEnds(mailing)).toEqual([
    "indeterminate crashed",
    "indeterminate crashed",
    "indeterminate crashed",
  ]);

  answered.give();
  await working;

  expect(requests).toHaveLength(1);
  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "indeterminate crashed",
    "submitted",
  ]);
});

test("the provider has the letter of one and says so late, while somebody else asks and never hears back: that one is not forgotten", async () => {
  const answered = createSignal();

  const mailing = startMailing({
    people: 2,
    answer: async ({ letters }, count) => {
      if (count > 1) {
        return "lost";
      }

      await answered.given;

      return letters.map(acceptFirst);
    },
  });

  const { worker, web, requests } = mailing;

  await writeToAll(mailing);

  const working = worker.advance("0m");

  await waitFor(() => expect(requests).toHaveLength(1));
  await web.advance("2h");
  answered.give();
  await working;
  await web.advance("2d");

  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "indeterminate crashed",
  ]);
});

test("the provider refused one of them, and a slow server heard before that it has the letter: the yes counts", async () => {
  const answered = createSignal();

  const mailing = startMailing({
    people: 2,
    answer: async ({ letters }, count) => {
      if (count === 2) {
        return letters.map(refuseFirst);
      }

      if (count > 2) {
        return "lost";
      }

      await answered.given;

      return letters.map(acceptFirst);
    },
  });

  const { worker, web, clock, requests } = mailing;

  await writeToAll(mailing);

  const working = worker.advance("0m");

  await waitFor(() => expect(requests).toHaveLength(1));

  await advanceUntil(web, () => requests.length === 2);

  answered.give();
  await working;
  clock.moveTo(clock.now() + DAY * 60_000);
  await web.advance("1m");

  expect(requests).toHaveLength(2);
  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "indeterminate crashed",
  ]);
});

test("the provider refused one of them, and a slow server hears about the other one while the same batch goes out again: only the last answer about the first one counts", async () => {
  const answered = createSignal();
  const again = createSignal();

  const mailing = startMailing({
    people: 2,
    answer: async ({ letters }, count) => {
      if (count === 2) {
        return letters.map(refuseFirst);
      }

      if (count > 2) {
        await again.given;

        return letters.map(accept);
      }

      await answered.given;

      return letters.map(acceptSecond);
    },
  });

  const { worker, web, requests } = mailing;

  await writeToAll(mailing);

  const working = worker.advance("0m");

  await waitFor(() => expect(requests).toHaveLength(1));

  await advanceUntil(web, () => requests.length === 2);

  const repeating = web.advance("1m");

  await waitFor(() => expect(requests).toHaveLength(3));
  answered.give();
  await working;
  again.give();
  await repeating;

  expect(requests).toHaveLength(3);
  expect(await listEnds(mailing)).toEqual(["submitted", "submitted"]);
});

test("somebody is forgotten while the provider has their letter and is busy for another one: no batch remembers their address", async () => {
  const [first] = startMailing().everybody;
  const hash = await hashAddress(`${first?.id}`);
  let statement = 0;
  let hasSlept = true;

  while (hasSlept) {
    const mailing = startMailing({
      people: 2,
      answer: async ({ letters }, count) => {
        if (count === 1) {
          return "lost";
        }

        return letters.map(acceptFirst);
      },
    });

    const { web, worker, nap } = mailing;

    const readAll = async () => JSON.stringify(await mailing.readBatches());

    statement += 1;
    await writeToAll(mailing);
    await web.advance("0m");
    nap.plan(statement);

    const working = worker.advance("1m");

    await standStill();
    hasSlept = nap.isAsleep;

    // Nobody disturbed the last round, so there is something to forget.
    if (!hasSlept) {
      expect(await readAll()).toContain(hash);
    }

    const forgetting = web
      .person({ user: { id: UserId.parse("p1") } })
      .forget();

    await standStill();
    nap.end();
    await Promise.all([working, forgetting]);

    expect(await readAll(), `before statement ${statement}`).not.toContain(
      hash,
    );
  }

  expect(statement).toBeGreaterThan(5);
}, 180_000);

test("two workers find the same batch after a doubt: only one of them asks", async () => {
  const answered = createSignal();

  const mailing = startMailing({
    answer: async ({ letters }, count) => {
      if (count === 1) {
        return "taken";
      }

      await answered.given;

      return letters.map(accept);
    },
  });

  const { worker, web, requests } = mailing;

  await writeToAll(mailing);
  await web.advance("29s");

  const working = web.advance("1s");

  await waitFor(() => expect(requests).toHaveLength(2));
  await worker.advance("0m");
  answered.give();
  await working;

  expect(requests).toHaveLength(2);
  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "submitted",
    "submitted",
  ]);
});

test("the provider answers about fewer than it got: nobody knows about any of them", async () => {
  const mailing = startMailing({
    answer: async ({ letters }, count) =>
      letters.map(accept).slice(count === 1 ? 1 : 0),
  });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(await listEnds(mailing)).toEqual(["pending", "pending", "pending"]);

  await mailing.web.advance("1m");

  expect(mailing.requests).toHaveLength(2);
  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "submitted",
    "submitted",
  ]);
});

test("the provider answers about fewer than it got, and never again: nobody is taken for the one before them", async () => {
  const mailing = startMailing({
    answer: async ({ letters }, count) => {
      if (count === 1) {
        return letters.map(accept).slice(1);
      }

      return "lost";
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("2d");

  expect(await listEnds(mailing)).toEqual([
    "indeterminate crashed",
    "indeterminate crashed",
    "indeterminate crashed",
  ]);
});

/** One is taken, nobody knows about one, and one is dead. */
const breakSecond = (letter: string): Answer | Error => {
  if (letter.startsWith("p1")) {
    return accept();
  }

  if (letter.startsWith("p2")) {
    return new Error("The connection of p2 broke");
  }

  return { status: "rejected", reason: "address-gone" };
};

test("nobody knows about one of them, and the provider remembers no keys: the clear answers of the others count", async () => {
  const mailing = startMailing({
    idempotent: "never",
    answer: async ({ letters }) => letters.map(breakSecond),
  });

  await writeToAll(mailing);
  await mailing.web.advance("1d");

  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "indeterminate crashed",
    "failed address-gone",
  ]);
  expect(mailing.requests).toHaveLength(1);
  expect(mailing.thrown).toEqual(["p2 Error: The connection of p2 broke"]);
});

test("nobody knows about one of them, and the provider remembers the key: exactly the same goes out again, and everybody gets it once", async () => {
  const mailing = startMailing({
    answer: async ({ letters }, count) =>
      letters.map(count === 1 ? breakSecond : accept),
  });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(await listEnds(mailing)).toEqual(["pending", "pending", "pending"]);

  await mailing.web.advance("1d");

  const [first, again, ...more] = mailing.requests;

  expect(again).toEqual({ ...first, minute: 0.5 });
  expect(more).toEqual([]);
  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "submitted",
    "submitted",
  ]);
  expect(mailing.arrived()).toEqual(once);
  expect(mailing.wrong).toEqual([]);
});

test("nobody ever knows about one of them: when the key is forgotten, the clear answers of the others still count", async () => {
  const mailing = startMailing({
    answer: async ({ letters }) => letters.map(breakSecond),
  });

  await writeToAll(mailing);
  await mailing.web.advance("3d");

  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "indeterminate crashed",
    "failed address-gone",
  ]);
  expect(mailing.requests.length).toBeGreaterThan(1);
  expect(mailing.requests.at(-1)?.minute).toBeLessThan(DAY);
  expect(mailing.arrived()).toEqual({ "p1: Hello": 1 });
});

test("nobody knows about one of them, and no worker was there until the key was forgotten: the clear answers of the others count", async () => {
  const mailing = startMailing({
    answer: async ({ letters }) => letters.map(breakSecond),
  });

  const { web, clock, requests } = mailing;

  await writeToAll(mailing);
  await web.advance("0m");
  clock.moveTo(clock.now() + 25 * 60 * 60_000);
  await web.advance("0m");

  expect(requests).toHaveLength(1);
  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "indeterminate crashed",
    "failed address-gone",
  ]);
});

test("nobody knows about one of them, who is cancelled: nobody asks again, and the clear answers of the others count", async () => {
  const mailing = startMailing({
    answer: async ({ letters }) => letters.map(breakSecond),
  });

  const { web, letter, requests } = mailing;

  await writeToAll(mailing);
  await web.advance("0m");
  await letter.cancel({ n: 1, to: second });
  await web.advance("1d");

  expect(requests).toHaveLength(1);
  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "indeterminate crashed",
    "failed address-gone",
  ]);
});

test("the provider said no to one of them, and nobody knows what it says when the same batch comes again: the no does not count any more", async () => {
  const mailing = startMailing({
    answer: async ({ letters }, count) => {
      if (count === 1) {
        return letters.map(breakSecond);
      }

      return "taken";
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("3d");

  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "indeterminate crashed",
    "indeterminate crashed",
  ]);
});

test("the provider said no to one of them, and the worker dies while it asks for the same batch again: the no does not count any more", async () => {
  const answered = createSignal();

  const mailing = startMailing({
    answer: async ({ letters }, count) => {
      if (count === 1) {
        return letters.map(breakSecond);
      }

      await answered.given;

      return "taken";
    },
  });

  const { worker, web, clock, die, requests } = mailing;

  await writeToAll(mailing);
  await web.advance("0m");

  const working = worker.advance("1m").catch(() => "dead");

  await waitFor(() => expect(requests).toHaveLength(2));
  die();
  answered.give();

  expect(await working).toBe("dead");

  clock.moveTo(clock.now() + 25 * 60 * 60_000);
  await web.advance("0m");

  expect(requests).toHaveLength(2);
  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "indeterminate crashed",
    "indeterminate crashed",
  ]);
});

test("nobody waited long enough for the answer about one of them: that is a timeout", async () => {
  const mailing = startMailing({
    idempotent: "never",
    people: 2,
    answer: async ({ letters }) =>
      letters.map((letter): Answer | Error => {
        if (letter.startsWith("p1")) {
          return accept();
        }

        return new DOMException("Slow", "TimeoutError");
      }),
  });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "indeterminate timeout",
  ]);
});

test("one request of several broke, and it was for two of them: that is told once", async () => {
  const mailing = startMailing({
    idempotent: "never",
    answer: async ({ letters }) => {
      const broken = new Error("The connection broke");

      return letters.map((letter): Answer | Error => {
        if (letter.startsWith("p2")) {
          return accept();
        }

        return broken;
      });
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(await listEnds(mailing)).toEqual([
    "indeterminate crashed",
    "submitted",
    "indeterminate crashed",
  ]);
  expect(mailing.thrown).toHaveLength(1);
  expect(mailing.thrown[0]).toMatch(/^p[13] Error: The connection broke$/);
});

test("the provider takes nothing until somebody does something about it: the app hears why, once for each request, and everything waits", async () => {
  const mailing = startMailing({
    answer: async ({ letters }, count) => {
      const because = new Error("The key is wrong");

      return letters.map((): Answer => {
        if (count > 1) {
          return accept();
        }

        return { status: "busy", because };
      });
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(await listEnds(mailing)).toEqual(["pending", "pending", "pending"]);
  expect(mailing.thrown).toHaveLength(1);
  // All three are due at the same moment, so any of them can speak for the request.
  expect(mailing.thrown[0]).toMatch(/^p[123] Error: The key is wrong$/);

  await mailing.web.advance("1h");

  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "submitted",
    "submitted",
  ]);
  expect(mailing.thrown).toHaveLength(1);
  expect(mailing.arrived()).toEqual(once);
});

test("a code cannot go until somebody does something about it: the app hears why, and it waits", async () => {
  const mailing = startMailing({
    people: 1,
    answer: async (_, count) => {
      if (count > 1) {
        return [accept()];
      }

      return [{ status: "busy", because: new Error("The key is wrong") }];
    },
  });

  await mailing.code({ to: mailing.everybody, n: 1 }, none);
  await mailing.web.advance("0m");

  expect(mailing.thrown).toEqual(["p1 Error: The key is wrong"]);

  await mailing.web.advance("1h");

  expect(mailing.requests).toHaveLength(2);
  expect(mailing.arrived()).toEqual({ "p1: Hello": 1 });
});

test("a batch is one request, so it counts once for the speed of a channel", async () => {
  const mailing = startMailing({ people: 9, max: 3, rate: "1/min" });

  await writeToAll(mailing);
  await mailing.web.advance("5m");

  expect(mailing.requests.map(({ minute }) => minute)).toEqual([0, 1, 2]);
});

test("the app cannot look up one of them for long: it goes alone, and that counts for the speed, too", async () => {
  const found = createSignal();

  const mailing = startMailing({
    people: 5,
    max: 3,
    rate: "1/min",
    check: async (id) => {
      if (id === "p2") {
        await found.given;
      }

      return true;
    },
  });

  await writeToAll(mailing);

  const working = mailing.web.advance("0m");

  await waitFor(() => expect(mailing.requests).toHaveLength(1));

  found.give();
  await working;
  await mailing.web.advance("5m");

  expect(
    mailing.requests.map(({ letters, minute }) => [letters.length, minute]),
  ).toEqual([
    [2, 0],
    [1, 0],
    [2, 2],
  ]);
}, 10_000);

test("one is asked about again after a doubt while others are due: that is a request of its own, and waits for the speed like any other", async () => {
  const mailing = startMailing({
    rate: "1/min",
    answer: async ({ letters }, count) => {
      if (count === 1) {
        return "taken";
      }

      return letters.map(accept);
    },
  });

  const { letter, everybody, requests, web } = mailing;

  await letter({ to: second, n: 1 }, none);
  await web.advance("0m");
  await letter({ to: everybody, n: 2 }, none);
  await web.advance("5m");

  expect(requests.map(({ type, minute }) => [type, minute])).toEqual([
    ["alone", 0],
    ["batch", 1],
    ["alone", 2],
  ]);
});

test("some are asked about again while somebody else is looked up for an hour: each of them counts for the speed, too", async () => {
  let isAnswering = false;
  let isSlow = false;

  const mailing = startMailing({
    people: 4,
    rate: "1/min",
    answer: async ({ letters }) => {
      if (!isAnswering) {
        return "lost";
      }

      return letters.map(accept);
    },
    check: async () => {
      if (isSlow) {
        isSlow = false;
        mailing.clock.moveTo(mailing.clock.now() + 3_600_000);
      }

      return true;
    },
  });

  const { letter, everybody, requests, web } = mailing;

  // Nobody knows about three of them, and each is a request of its own.
  for (const to of everybody.slice(1)) {
    await letter({ to, n: 1 }, none);
    await web.advance("2m");
  }

  await web.advance("1h");
  requests.length = 0;
  isAnswering = true;
  isSlow = true;
  await letter({ to: everybody.slice(0, 1), n: 1 }, none);
  await web.advance("3h");

  const minutes = requests.map(({ minute }) => minute);

  expect(minutes).toHaveLength(4);
  expect(new Set(minutes).size).toBe(4);
});

test("the database fails once while everybody is gathered: they still go", async () => {
  const mailing = startMailing();
  const { web, worker, requests, fail } = mailing;

  await writeToAll(mailing);
  fail("take what is due", 3);

  await expect(worker.advance("0m")).rejects.toThrow("The database is away");

  expect(requests.map(({ letters }) => letters.length)).toEqual([3]);

  await web.advance("1h");

  expect(mailing.arrived()).toEqual(once);
});

test("nobody knows for longer than the history: the batch is still there, and exactly the same goes out again", async () => {
  const mailing = startMailing({
    answer: async ({ letters }, count) => {
      if (count === 1) {
        return "taken";
      }

      return letters.map(accept);
    },
  });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(await mailing.cleanUp()).toBe(0);

  await mailing.web.advance("1h");

  expect(mailing.requests).toHaveLength(2);
  expect(mailing.arrived()).toEqual(once);
  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "submitted",
    "submitted",
  ]);
});

test("this server cannot open one of them: the others go, and it follows", async () => {
  let isAway = true;

  const mailing = startMailing({
    open: async (sealed) => {
      if (isAway && sealed.includes("p2")) {
        isAway = false;

        throw new Error("No key");
      }

      return sealed;
    },
  });

  await mailing.hidden({ to: mailing.everybody, word: "Hello" }, none);
  await mailing.web.advance("1h");

  expect(listLetters(mailing)).toEqual([
    ["p1: Hello", "p3: Hello"],
    ["p2: Hello"],
  ]);
  expect(mailing.wrong).toEqual([]);
  expect(await mailing.cleanUp()).toBe(0);
});

test("this server can open none of them: there is no empty request, and all of them follow", async () => {
  let left = 3;

  const mailing = startMailing({
    open: async (sealed) => {
      if (left > 0 && sealed.includes("address")) {
        left -= 1;

        throw new Error("No key");
      }

      return sealed;
    },
  });

  await mailing.hidden({ to: mailing.everybody, word: "Hello" }, none);
  await mailing.web.advance("1h");

  expect(mailing.requests.map(({ letters }) => letters.length)).toEqual([3]);
  expect(await mailing.cleanUp()).toBe(0);
});

const unopened = [
  { name: "one of them", count: 1 },
  { name: "any of them", count: 3 },
];

test.each(unopened)(
  "this server cannot open $name, and dies anywhere on its way: all of them still arrive once",
  async ({ count }) => {
    await interruptEverywhere(
      () => {
        let left = count;

        return {
          open: async (sealed) => {
            if (left > 0 && sealed.includes("address")) {
              left -= 1;

              throw new Error("No key");
            }

            return sealed;
          },
        };
      },
      {
        write: ({ hidden, everybody }) =>
          hidden({ to: everybody, word: "Hello" }, none),
        other: async ({ die }) => die(),
        check: async (mailing, moment) => {
          expect(mailing.wrong, moment).toEqual([]);
          expect(mailing.arrived(), moment).toEqual(once);
          expect(await listEnds(mailing, "hidden"), moment).toEqual([
            "submitted",
            "submitted",
            "submitted",
          ]);
          expect(await listSealed(mailing), moment).toEqual([]);
        },
      },
    );
  },
  180_000,
);

test("a real worker, with several places: 250 letters are three requests", async () => {
  const sizes: number[] = [];

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: async () => ({ status: "submitted" }),
    batch: {
      max: 100,
      send: async ({ messages }) => {
        sizes.push(messages.length);

        return messages.map(accept);
      },
    },
  });

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: "live",
  });

  const letter = app.notification({ ...hello, channels: { post: "now" } });
  const { notify, worker } = app.serve({ a: { letter } });

  const everybody = Array.from({ length: 250 }, (_, index) => ({
    id: UserId.parse(`p${index}`),
  }));

  await notify.a.letter({ to: everybody, n: 1 }, none);
  await worker.run();

  expect(sizes.sort((one, other) => other - one)).toEqual([100, 100, 50]);
}, 20_000);

test("the app cannot look up one of them: the others do not wait for that", async () => {
  const found = createSignal();

  const mailing = startMailing({
    check: async (id) => {
      if (id === "p2") {
        await found.given;
      }

      return true;
    },
  });

  await writeToAll(mailing);

  const working = mailing.web.advance("0m");

  await waitFor(() =>
    expect(listLetters(mailing)).toEqual([["p1: Hello", "p3: Hello"]]),
  );

  found.give();
  await working;

  expect(mailing.arrived()).toEqual(once);
}, 10_000);

test("whoever is told no by the app is not in the batch", async () => {
  const mailing = startMailing({ check: async (id) => id !== "p2" });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(listLetters(mailing)).toEqual([["p1: Hello", "p3: Hello"]]);
  expect(await listEnds(mailing)).toEqual([
    "submitted",
    "dropped relevant",
    "submitted",
  ]);
});

/** The batches that left, and are still in the store. Hashes of addresses are in them. */
const listSealed = async ({ readBatches }: Mailing) => {
  const batches = await readBatches();

  return batches.filter(({ state }) => state !== "open" && state !== "void");
};

/** Once for every statement of the worker, each time with new servers. */
const interruptEverywhere = async (
  getOptions: () => Parameters<typeof startMailing>[0],
  {
    write = writeToAll,
    sleeper = "connection",
    other,
    check,
  }: {
    write?: (mailing: Mailing) => Promise<unknown>;
    sleeper?: "connection" | "server";
    other: (mailing: Mailing) => Promise<unknown>;
    check: (mailing: Mailing, moment: string) => Promise<void>;
  },
) => {
  let statement = 0;
  let hasSlept = true;

  while (hasSlept) {
    const mailing = startMailing(getOptions());
    const { nap, worker, web } = mailing;

    statement += 1;
    await write(mailing);
    nap.plan(statement, sleeper);

    const working = worker.advance("0m").catch((error: unknown) => {
      if (!/server is dead|database is away/.test(`${error}`)) {
        throw error;
      }
    });

    await standStill();
    hasSlept = nap.isAsleep;

    const happening = other(mailing);

    await standStill();
    nap.end();
    await Promise.all([working, happening]);
    await web.advance("1d");
    await check(mailing, `before statement ${statement}`);
  }

  return statement;
};

const fittings: {
  name: string;
  options: Parameters<typeof startMailing>[0];
}[] = [
  { name: "all of them fit", options: {} },
  {
    name: "one of them goes alone",
    options: { fits: ({ address }) => address !== "p2" },
  },
];

test.each(fittings)(
  "a worker dies anywhere on its way, $name: every letter arrives once, and everybody knows it",
  async ({ options }) => {
    const statements = await interruptEverywhere(() => options, {
      other: async ({ die }) => die(),
      check: async (mailing, moment) => {
        expect(mailing.wrong, moment).toEqual([]);
        expect(mailing.arrived(), moment).toEqual(once);
        expect(await listEnds(mailing), moment).toEqual([
          "submitted",
          "submitted",
          "submitted",
        ]);
        expect(await listSealed(mailing), moment).toEqual([]);
      },
    });

    expect(statements).toBeGreaterThan(40);
  },
  180_000,
);

test("a server is frozen for longer than the history: every letter arrives once, whether it goes on, breaks after that, or somebody else has taken over", async () => {
  const others: ((mailing: Mailing) => Promise<unknown>)[] = [
    ({ cleanUp }) => cleanUp(),
    async ({ cleanUp, fail }) => {
      await cleanUp();
      fail("write a batch", 1);
    },
    async ({ web, cleanUp }) => {
      await web.advance("1h");
      await cleanUp();
    },
  ];

  for (const other of others) {
    await interruptEverywhere(() => ({}), {
      sleeper: "server",
      other,
      check: async (mailing, moment) => {
        expect(mailing.wrong, moment).toEqual([]);
        expect(mailing.arrived(), moment).toEqual(once);

        // What was over is cleaned up as well.
        for (const end of await listEnds(mailing)) {
          expect(["submitted", undefined], moment).toContain(end);
        }
      },
    });
  }
}, 180_000);

test("a worker sleeps anywhere on its way until somebody else has taken over: nothing arrives twice", async () => {
  await interruptEverywhere(() => ({}), {
    other: ({ web }) => web.advance("2h"),
    check: async (mailing, moment) => {
      expect(mailing.wrong, moment).toEqual([]);
      expect(mailing.arrived(), moment).toEqual(once);
    },
  });
}, 180_000);

test("somebody else has taken over, and the batch is cleaned up before the first worker wakes up: nothing arrives twice", async () => {
  await interruptEverywhere(() => ({ idempotent: "never" }), {
    other: async ({ web, loseBatches }) => {
      await web.advance("2h");
      await loseBatches();
    },
    check: async (mailing, moment) => {
      expect(
        Object.values(mailing.arrived()).filter((times) => times > 1),
        moment,
      ).toEqual([]);
    },
  });
}, 180_000);

test.each(fittings)(
  "a provider that knows no keys, $name: whatever happens to a worker, nothing arrives twice",
  async ({ options }) => {
    const others: ((mailing: Mailing) => Promise<unknown>)[] = [
      async ({ die }) => die(),
      ({ web }) => web.advance("2h"),
    ];

    for (const other of others) {
      await interruptEverywhere(() => ({ ...options, idempotent: "never" }), {
        other,
        check: async (mailing, moment) => {
          const arrived = mailing.arrived();
          const ends = await listEnds(mailing);

          for (const [index, end] of ends.entries()) {
            const times = arrived[`p${index + 1}: Hello`] ?? 0;

            expect(times, moment).toBeLessThanOrEqual(1);
            expect(["submitted", "indeterminate crashed"], moment).toContain(
              end,
            );
            expect(end === "submitted" && times === 0, moment).toBe(false);
          }
        },
      });
    }
  },
  180_000,
);

test("somebody is forgotten or cancelled at any moment: the others still get theirs, and nobody gets it twice", async () => {
  const others: ((mailing: Mailing) => Promise<unknown>)[] = [
    ({ web }) => web.person({ user: second }).forget(),
    ({ letter }) => letter.cancel({ n: 1, to: second }),
  ];

  for (const other of others) {
    await interruptEverywhere(
      () => ({
        answer: async ({ letters }, count) => {
          if (count === 1) {
            return "lost";
          }

          return letters.map(accept);
        },
      }),
      {
        other,
        check: async (mailing, moment) => {
          const { "p2: Hello": times = 0, ...rest } = mailing.arrived();
          const [one, , three] = await listEnds(mailing);
          const both = { "p1: Hello": 1, "p3: Hello": 1 };
          const expected = one === "submitted" ? both : {};

          expect(mailing.wrong, moment).toEqual([]);
          expect(times, moment).toBeLessThanOrEqual(1);
          expect(["submitted", "indeterminate crashed"], moment).toContain(one);
          expect(three, moment).toBe(one);
          expect(rest, moment).toEqual(expected);
          expect(await listSealed(mailing), moment).toEqual([]);
        },
      },
    );
  }
}, 180_000);

test("somebody is cancelled or forgotten, or switches it off, before the batch leaves: they never get it, also if the worker dies right after that", async () => {
  const others: ((mailing: Mailing) => Promise<unknown>)[] = [
    ({ web }) => web.person({ user: second }).forget(),
    ({ web }) => web.person({ user: second }).prefer({ post: false }),
    ({ letter }) => letter.cancel({ n: 1, to: second }),
  ];

  for (const other of others) {
    for (const isDying of [false, true]) {
      const early = new Set<Mailing>();

      await interruptEverywhere(() => ({}), {
        other: async (mailing) => {
          await other(mailing);

          // The worker still sleeps, so nothing has left.
          if (mailing.nap.isAsleep && mailing.requests.length === 0) {
            early.add(mailing);
          }

          if (isDying) {
            mailing.die();
          }
        },
        check: async (mailing, moment) => {
          const { "p2: Hello": times = 0, ...rest } = mailing.arrived();

          expect(rest, moment).toEqual({ "p1: Hello": 1, "p3: Hello": 1 });
          expect(times, moment).toBeLessThanOrEqual(early.has(mailing) ? 0 : 1);
        },
      });

      expect(early.size).toBeGreaterThan(20);
    }
  }
}, 180_000);

test("somebody is cancelled at any moment before the batch leaves: a plugin hears that once", async () => {
  await interruptEverywhere(() => ({}), {
    other: ({ letter }) => letter.cancel({ n: 1, to: second }),
    check: async ({ heard }, moment) => {
      expect(
        heard.filter((line) => line.startsWith("p2")),
        moment,
      ).toHaveLength(1);
    },
  });
}, 180_000);

test("one of two messages is cancelled before the batch leaves: nobody gets its words, and the other one still arrives", async () => {
  const early = new Set<Mailing>();

  await interruptEverywhere(() => ({}), {
    write: async ({ chat, everybody, clock }) => {
      await chat({ to: everybody, n: 1 }, none);
      await chat({ to: everybody, n: 2 }, none);
      clock.moveTo(clock.now() + 5 * 60_000);
    },
    other: async (mailing) => {
      await mailing.chat.cancel({ n: 2, to: second });

      if (mailing.nap.isAsleep && mailing.requests.length === 0) {
        early.add(mailing);
      }
    },
    check: async (mailing, moment) => {
      const { "p2: 1": alone, "p2: 1+2": both, ...rest } = mailing.arrived();
      const isEarly = early.has(mailing);

      expect(rest, moment).toEqual({ "p1: 1+2": 1, "p3: 1+2": 1 });
      expect((alone ?? 0) + (both ?? 0), moment).toBe(1);
      expect(isEarly && both !== undefined, moment).toBe(false);
    },
  });

  expect(early.size).toBeGreaterThan(20);
}, 180_000);

test("a test world never asks the real provider for a batch", async () => {
  const mailing = startMailing({ isLive: false });

  await writeToAll(mailing);
  await mailing.web.advance("0m");

  expect(mailing.requests).toEqual([]);
  expect(mailing.web.outbox.post).toHaveLength(3);
});
