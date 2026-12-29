import { startLeaving } from "src/laws/leaving.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { createSignal } from "src/laws/signal.fixture";
import type { Answer } from "src/types/Answer";
import { expect, test } from "vitest";

const once = { to: bob, n: 1 };

/** These two are of one group. */
const pair = { one: { to: bob, n: 2.1 }, other: { to: bob, n: 2.2 } };

const TAKEN = { status: "submitted", id: "r1" } satisfies Answer;
const REFUSED = { status: "rejected", reason: "refused" } satisfies Answer;

const breakDown = () => {
  throw new Error("The connection broke");
};

const DAY = 24 * 60 * 60_000;

test("the provider answers when everybody has given up: a yes is still good to know", async () => {
  const town = startLeaving(async () => {
    // Longer than the lease, and the other server cleans up.
    await town.other.advance("5m");

    expect(await town.explain(once)).toContainEqual({
      status: "indeterminate",
      reason: "crashed",
    });

    return { status: "submitted", id: "r1" };
  });

  await town.letter(once, none);
  await town.one.advance("1h");

  expect(town.requests).toHaveLength(1);
  expect((await town.explain(once)).at(-1)).toMatchObject({
    status: "submitted",
  });
  expect(
    await town.one.confirm.post({ id: "r1" }, { status: "delivered" }),
  ).toEqual({ status: "recorded" });
});

test("a late no changes nothing: the other server has asked again, and got a yes", async () => {
  const town = startLeaving(
    async (attempt) => {
      if (attempt > 1) {
        return TAKEN;
      }

      await town.other.advance("5m");

      return { status: "rejected", reason: "refused" };
    },
    { idempotent: "24h" },
  );

  await town.letter(once, none);
  await town.one.advance("1h");

  const [first, second] = town.requests;

  expect(town.requests).toHaveLength(2);
  expect(second).toEqual(first);
  expect((await town.explain(once)).at(-1)).toMatchObject({
    status: "submitted",
  });
});

test("a late busy changes nothing either: the other server is asking right now, and that arrives", async () => {
  const begun = createSignal();
  const heard = createSignal();
  let others: Promise<unknown> = Promise.resolve();

  const town = startLeaving(
    async (attempt) => {
      if (attempt === 1) {
        others = town.other.advance("5m");
        await begun.given;

        return { status: "busy" };
      }

      begun.give();
      await heard.given;

      return TAKEN;
    },
    { idempotent: "24h" },
  );

  await town.letter(once, none);
  await town.one.advance("0m");
  heard.give();
  await others;
  await town.one.advance("1d");

  const [first, second] = town.requests;

  expect(town.requests).toHaveLength(2);
  expect(second).toEqual(first);
});

test.each(["seen", "cancel"] satisfies ("seen" | "cancel")[])(
  "%s while it is on its way, and the provider did not take it: dropped, and not tried again",
  async (stop) => {
    const by = stop === "seen" ? "seen" : "cancelled";

    for (const answer of [
      { status: "busy" } satisfies { status: "busy" },
      { status: "rejected", reason: "refused" } satisfies {
        status: "rejected";
        reason: "refused";
      },
    ]) {
      const town = startLeaving(async () => {
        await town.letter[stop](once);

        return answer;
      });

      await town.letter(once, none);
      await town.one.advance("1d");

      expect(town.requests, answer.status).toHaveLength(1);
      expect((await town.explain(once)).at(-1), answer.status).toEqual({
        status: "dropped",
        by,
      });
    }
  },
);

test.each([{ when: "before" }, { when: "after" }])(
  "seen $when the connection breaks: not sent again, and nobody calls it dropped",
  async ({ when }) => {
    const town = startLeaving(
      async () => {
        if (when === "before") {
          await town.letter.seen(once);
        }

        throw new Error("The connection broke");
      },
      { idempotent: "24h" },
    );

    await town.letter(once, none);
    await town.one.advance("0m");
    await town.letter.seen(once);

    expect((await town.explain(once)).at(-1)).toEqual({
      status: "indeterminate",
      reason: "crashed",
    });

    await town.one.advance("1d");

    expect(town.requests).toHaveLength(1);
  },
);

test("forgotten while it is on its way: the answer is written down nowhere", async () => {
  const town = startLeaving(async () => {
    await town.other.person({ user: bob }).forget();

    return { status: "submitted", id: "r1" };
  });

  await town.letter(once, none);
  await town.one.advance("1h");

  expect(await town.letter.explain(once)).toEqual([]);
  expect(
    await town.one.confirm.post({ id: "r1" }, { status: "delivered" }),
  ).toEqual({ status: "unknown-message" });
});

test("the provider says come back in three days, but it is useless after one: it ends then, and not later", async () => {
  const town = startLeaving(async () => ({ status: "busy", after: "3d" }));

  await town.letter(once, none);
  await town.one.advance("1h");

  expect((await town.explain(once)).at(-1)).toEqual({
    status: "pending",
    until: new Date(noon.getTime() + DAY),
  });

  await town.one.advance("23h");

  expect((await town.explain(once)).at(-1)).toEqual({
    status: "dropped",
    by: "expired",
  });
  expect(town.requests).toHaveLength(1);
});

test("nobody heard back, and after that the provider is only busy: it says why nobody knows", async () => {
  const town = startLeaving(
    async (attempt) => {
      if (attempt === 1) {
        throw new DOMException("No answer", "TimeoutError");
      }

      return { status: "busy" };
    },
    { idempotent: "24h" },
  );

  await town.letter(once, none);
  await town.one.advance("2d");

  expect(new Set(town.requests.map(({ key }) => key)).size).toBe(1);
  expect(town.requests.length).toBeGreaterThan(1);
  expect((await town.explain(once)).at(-1)).toEqual({
    status: "indeterminate",
    reason: "timeout",
  });
});

test.each([
  { name: "yes: it did arrive, and nobody asks again", late: TAKEN },
  { name: "no: that says nothing about the later ones", late: REFUSED },
])(
  "the first answer comes while everybody else waits to ask again, and is a $name",
  async ({ late }) => {
    let asked = 0;

    const town = startLeaving(
      async (attempt) => {
        if (attempt === 1) {
          await town.other.advance("5m");
          asked = town.requests.length;

          return late;
        }

        if (town.clock.now() < noon.getTime() + DAY / 24) {
          return breakDown();
        }

        return { status: "submitted", id: "r2" };
      },
      { idempotent: "24h" },
    );

    await town.letter(once, none);
    await town.one.advance("3h");

    expect(asked).toBeGreaterThan(1);
    expect(town.requests.length > asked).toBe(late === REFUSED);
    expect((await town.explain(once)).at(-1)).toEqual({
      status: "submitted",
      id: late === TAKEN ? "r1" : "r2",
    });
  },
);

test("the first yes comes while another server is asking: whatever that one hears, it did arrive", async () => {
  const begun = createSignal();
  const heard = createSignal();
  let others: Promise<unknown> = Promise.resolve();

  const town = startLeaving(
    async (attempt) => {
      if (attempt === 1) {
        others = town.other.advance("5m");
        await begun.given;

        return TAKEN;
      }

      begun.give();
      await heard.given;

      return REFUSED;
    },
    { idempotent: "24h" },
  );

  await town.letter(once, none);
  await town.one.advance("0m");
  heard.give();
  await others;

  expect((await town.explain(once)).at(-1)).toEqual(TAKEN);
});

test("two servers hear a yes: it is written down once, with the id that came first", async () => {
  const town = startLeaving(
    async (attempt) => {
      if (attempt === 1) {
        await town.other.advance("5m");

        return { status: "submitted", id: "late" };
      }

      return TAKEN;
    },
    { idempotent: "24h" },
  );

  await town.letter(once, none);
  await town.one.advance("1h");

  const outcomes = await town.explain(once);

  expect(outcomes.filter(({ status }) => status === "submitted")).toEqual([
    TAKEN,
  ]);
  expect(
    await town.one.confirm.post({ id: "r1" }, { status: "delivered" }),
  ).toEqual({ status: "recorded" });
});

test.each([
  { name: "is busy", first: async () => ({ status: "busy" }) },
  { name: "breaks down", first: async () => breakDown() },
] satisfies { name: string; first: () => Promise<Answer> }[])(
  "one of two is seen while both are on their way, and the provider $name: the other one still arrives",
  async ({ first }) => {
    const town = startLeaving(
      async (attempt) => {
        if (attempt > 1) {
          return TAKEN;
        }

        await town.letter.seen(pair.one);

        return first();
      },
      { idempotent: "24h" },
    );

    await town.letter(pair.one, none);
    await town.letter(pair.other, none);
    await town.one.advance("1h");

    expect(town.requests).toHaveLength(2);
    expect((await town.explain(pair.other)).at(-1)).toEqual(TAKEN);
  },
);

test("one of two is seen while nobody knows if they arrived: it is still asked again for the other one", async () => {
  const town = startLeaving(
    async (attempt) => {
      if (attempt === 1) {
        breakDown();
      }

      return TAKEN;
    },
    { idempotent: "24h" },
  );

  await town.letter(pair.one, none);
  await town.letter(pair.other, none);
  await town.one.advance("0m");
  await town.letter.seen(pair.one);
  await town.one.advance("1h");

  expect(town.requests).toHaveLength(2);
  expect((await town.explain(pair.other)).at(-1)).toEqual(TAKEN);
});

test.each(["seen", "cancel"] satisfies ("seen" | "cancel")[])(
  "%s for one of two while nobody knows if they arrived, and then the provider refuses: it failed for the other one",
  async (stop) => {
    const town = startLeaving(
      async (attempt) => {
        if (attempt === 1) {
          breakDown();
        }

        return REFUSED;
      },
      { idempotent: "24h" },
    );

    await town.letter(pair.one, none);
    await town.letter(pair.other, none);
    await town.one.advance("0m");
    await town.letter[stop](pair.one);
    await town.one.advance("1h");

    expect(town.requests).toHaveLength(2);
    expect((await town.explain(pair.one)).at(-1)).toEqual({
      status: "dropped",
      by: stop === "seen" ? "seen" : "cancelled",
    });
    expect((await town.explain(pair.other)).at(-1)).toEqual({
      status: "failed",
      reason: "refused",
    });
  },
);

test("one of two is cancelled before they leave: explain says nothing of the kind about the other one", async () => {
  const town = startLeaving(async () => TAKEN);

  await town.letter(pair.one, none);
  await town.letter(pair.other, none);
  await town.letter.cancel(pair.one);

  expect((await town.explain(pair.one)).at(-1)).toEqual({
    status: "dropped",
    by: "cancelled",
  });
  expect((await town.explain(pair.other)).at(-1)).toMatchObject({
    status: "pending",
  });
});

test("seen and then cancelled while it is on its way: it was seen", async () => {
  const town = startLeaving(async () => {
    await town.letter.seen(once);
    await town.letter.cancel(once);

    return REFUSED;
  });

  await town.letter(once, none);
  await town.one.advance("0m");

  expect((await town.explain(once)).at(-1)).toEqual({
    status: "dropped",
    by: "seen",
  });
});
