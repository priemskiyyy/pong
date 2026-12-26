import { none } from "src/laws/people.fixture";
import { bob, startPhones } from "src/laws/phones.fixture";
import type { Confirmation } from "src/types/Confirmation";
import { expect, test } from "vitest";

type Phones = ReturnType<typeof startPhones>;
type Answers = Parameters<Phones["answerWith"]>[0];
type Said = Answers[string];

type Truth =
  | "arrived"
  | "nobody knows"
  | "gone"
  | "refused"
  | "unwanted"
  | "complained"
  | "only if it rang";

/** What can happen to one phone: at once, and what a webhook says later. */
type Fate = {
  name: string;
  /** A new one each time, because some providers only say it once. */
  answer: () => Said;
  later?: Confirmation["status"];
  /** What somebody would find out who asks the provider. */
  truth: Truth;
};

const works: Said = { status: "submitted" };

const createBusy = (): Said => {
  let isBusy = true;

  return async () => {
    if (!isBusy) {
      return works;
    }

    isBusy = false;

    return { status: "busy" };
  };
};

const FATES: Fate[] = [
  { name: "takes it", answer: () => works, truth: "nobody knows" },
  {
    name: "takes it, and it arrives",
    answer: () => works,
    later: "delivered",
    truth: "arrived",
  },
  {
    name: "takes it, and it was dead",
    answer: () => works,
    later: "address-gone",
    truth: "gone",
  },
  {
    name: "takes it, and it bounces",
    answer: () => works,
    later: "refused",
    truth: "refused",
  },
  {
    name: "takes it, and somebody complains",
    answer: () => works,
    later: "complained",
    truth: "complained",
  },
  {
    name: "takes it, and the answer gets lost",
    answer: () => "taken",
    truth: "nobody knows",
  },
  {
    name: "gets nothing, and the connection breaks",
    answer: () => "lost",
    truth: "nobody knows",
  },
  {
    name: "is dead",
    answer: () => ({ status: "rejected", reason: "address-gone" }),
    truth: "gone",
  },
  {
    name: "takes it, and it bounces because they had complained before",
    answer: () => works,
    later: "unwanted",
    truth: "unwanted",
  },
  {
    name: "complained before",
    answer: () => ({ status: "rejected", reason: "unwanted" }),
    truth: "unwanted",
  },
  {
    name: "is refused",
    answer: () => ({ status: "rejected", reason: "refused" }),
    truth: "refused",
  },
  // It is asked again only if the other one was not taken.
  { name: "is busy at first", answer: createBusy, truth: "only if it rang" },
];

/** The first time, the connection breaks. A phone that somebody can reach has rung by then. */
const breakFirst = ({ answer, truth }: Fate): Said => {
  const later = answer();
  const isReached = !["refused", "unwanted", "gone"].includes(truth);
  let isFirst = true;

  return async () => {
    if (isFirst) {
      isFirst = false;

      if (isReached) {
        return "taken";
      }

      return "lost";
    }

    if (typeof later === "function") {
      return later();
    }

    return later;
  };
};

const findOut = (truth: Truth, hasRung: boolean): Truth => {
  if (truth !== "only if it rang") {
    return truth;
  }

  if (hasRung) {
    return "nobody knows";
  }

  return "refused";
};

const getExpected = (truths: Truth[]) => {
  if (truths.includes("complained")) {
    return "failed complained";
  }

  if (truths.includes("arrived")) {
    return "delivered";
  }

  if (truths.includes("nobody knows")) {
    return "nobody knows";
  }

  if (truths.includes("refused")) {
    return "failed refused";
  }

  if (truths.includes("unwanted")) {
    return "failed unwanted";
  }

  return "failed address-gone";
};

const pairs = FATES.flatMap((one) =>
  FATES.map((two) => ({
    title: `one phone ${one.name}, and the other one ${two.name}`,
    one,
    two,
  })),
);

const expectTruth = async (
  { one, two }: { one: Fate; two: Fate },
  {
    call,
    advance,
    answerWith,
    confirm,
    arrived,
    dead,
    explain,
    toAnswer,
  }: Phones & { toAnswer: (fate: Fate) => Said },
) => {
  answerWith({ one: toAnswer(one), two: toAnswer(two) });
  await call({ to: bob, n: 1 }, none);
  await advance("2h");

  for (const [token, { later }] of Object.entries({ one, two })) {
    if (later !== undefined) {
      await confirm.push({ id: `id of ${token}` }, { status: later });
    }
  }

  await advance("1d");

  const { push, sms } = await explain();

  const truths = [
    findOut(one.truth, arrived.includes("one")),
    findOut(two.truth, arrived.includes("two")),
  ];

  const expected = getExpected(truths);

  expect(push.at(-1)).toMatch(
    expected === "nobody knows" ? /^(submitted|indeterminate)/ : expected,
  );

  // The text message is only for whoever has certainly heard nothing.
  expect(sms.at(-1)).toBe(
    ["failed refused", "failed unwanted", "failed address-gone"].includes(
      expected,
    )
      ? "submitted"
      : "skipped not-needed",
  );

  expect(new Set(arrived).size).toBe(arrived.length);

  // An app that did not delete it hears of it again.
  expect(new Set(dead.map(({ address }) => JSON.stringify(address))).size).toBe(
    truths.filter((truth) => truth === "gone").length,
  );
};

test.each(pairs)("$title", async ({ one, two }) => {
  await expectTruth(
    { one, two },
    { ...startPhones(), toAnswer: ({ answer }) => answer() },
  );
});

test.each(pairs)("after a doubt about both, $title", async ({ one, two }) => {
  await expectTruth(
    { one, two },
    { ...startPhones({ idempotent: "1d" }), toAnswer: breakFirst },
  );
});
