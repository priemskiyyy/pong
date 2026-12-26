import { startInterrupted } from "src/laws/interrupted.fixture";
import { ann, bob, none, planned } from "src/laws/people.fixture";
import { standStill } from "src/laws/standStill.fixture";
import { expect, test } from "vitest";

type Town = ReturnType<typeof startInterrupted>;

const second = 1_000;
const minute = 60 * second;
const day = 24 * 60 * minute;

const first = { to: bob, n: 1 };
const third = { to: bob, n: 3 };

type Interruption = {
  before: (town: Town) => Promise<unknown>;
  other: (town: Town) => Promise<unknown>;
  after: (town: Town, statement: string) => Promise<unknown>;
};

/** Once for every statement, each time in a new town. */
const interruptEverywhere = async (
  server: "web" | "worker",
  {
    start = startInterrupted,
    before,
    run,
    other,
    after,
  }: Interruption & {
    start?: () => Town;
    run: (town: Town) => Promise<unknown>;
  },
) => {
  let statement = 0;
  let hasSlept = true;

  while (hasSlept) {
    const town = start();

    statement += 1;
    await before(town);

    hasSlept = await town.interrupt(server, statement, {
      run: () => run(town),
      other: () => other(town),
    });

    town.setCheck(() => true);
    await after(town, `before statement ${statement}`);
  }

  return statement;
};

/** Something happens while a worker is at any point of its work. */
const interruptWorker = async (interruption: Interruption) => {
  const statements = await interruptEverywhere("worker", {
    ...interruption,
    run: ({ work }) => work(),
  });

  // Taking, asking, the last look and writing down what became of it.
  expect(statements).toBeGreaterThan(20);
};

const listEmails = ({ emails }: Town) =>
  emails().flatMap(({ content }) => content.subject.split("+"));

const listTexts = ({ texts }: Town) =>
  texts().flatMap(({ content }) => content.text.split("+"));

/** The app cannot look up message 3 right now, so that one is tried again later. */
const fail = () => {
  throw new Error("The database is down");
};

const sendBoth = async ({ chat }: Town) => {
  await chat(first, none);
  await chat(third, none);
};

const explain = async ({ chat }: Town) => {
  const [found] = await chat.explain(first);

  return found?.channels.email.at(-1)?.outcome;
};

test("a server dies in the middle of anything: nothing is lost, and nothing comes twice", async () => {
  await interruptWorker({
    before: sendBoth,
    other: ({ die }) => die(),
    after: async (town, statement) => {
      await town.web.advance("1h");

      // With the same id, the provider has it once.
      const ids = new Set(town.emails().map(({ id }) => id));

      expect(new Set(listEmails(town)), statement).toEqual(new Set(["1", "3"]));
      expect(ids.size, statement).toBe(1);
      expect(await explain(town), statement).toMatchObject({
        status: "submitted",
      });
    },
  });
});

test("a message that comes while its group is leaving arrives as well, and once", async () => {
  const after = async (town: Town, statement: string) => {
    await town.web.advance("1h");
    expect(listEmails(town).sort(), statement).toEqual(["1", "3"]);
  };

  await interruptWorker({
    before: ({ chat }) => chat(first, none),
    other: ({ chat }) => chat(third, none),
    after,
  });

  const statements = await interruptEverywhere("web", {
    before: ({ chat }) => chat(first, none),
    run: ({ chat }) => chat(third, none),
    other: ({ work }) => work(),
    after,
  });

  // Both channels look for a place in the group.
  expect(statements).toBeGreaterThan(8);
});

const later = planned("2026-12-23T18:00:00Z");

const crossings = [-1, 1].flatMap((step) => [
  {
    name: "one of them saw the last one",
    step,
    n: 3,
    cross: ({ otherChat }: Town) => otherChat.seen({ to: bob, n: 1 }),
  },
  {
    name: "the last one is cancelled for everybody",
    step,
    n: 3,
    cross: ({ otherChat }: Town) => otherChat.cancel({ n: 1 }),
  },
  {
    name: "the same one is cancelled for everybody",
    step,
    n: 1,
    cross: ({ otherChat }: Town) => otherChat.cancel({ n: 1 }),
  },
]);

test.each(crossings)(
  "a send in the transaction of the app never dies of a deadlock: $name, and the next id is $step further",
  async ({ step, n, cross }) => {
    const statements = await interruptEverywhere("web", {
      start: () => {
        let last = 1000;

        return startInterrupted({
          create: () => {
            last += step;

            return `${last}`;
          },
        });
      },
      before: async ({ chat }) => {
        await chat({ to: bob, n: 1 }, none);
        await chat({ to: ann, n: 1 }, none);
      },
      run: ({ chat, transaction }) =>
        transaction(async (tx) => {
          await chat({ to: [bob, ann], n }, { ...later, tx });
        }),
      other: cross,
      after: async (town, statement) => {
        await town.web.advance("1d");
        expect(listEmails(town).includes("3"), statement).toBe(n === 3);
      },
    });

    expect(statements).toBeGreaterThan(15);
  },
);

test("a whole room is cancelled while the app sends into it: its transaction never dies of a deadlock", async () => {
  const room = "kitchen";

  const statements = await interruptEverywhere("web", {
    before: async ({ chat }) => {
      await chat({ to: [bob, ann], n: 1, room }, none);
      await chat({ to: bob, n: 3, room }, none);
    },
    // Bob has it already, and Ann, who comes first, does not.
    run: ({ chat, transaction }) =>
      transaction(async (tx) => {
        await chat({ to: [bob, ann], n: 3, room }, { ...later, tx });
      }),
    other: ({ otherChat }) => otherChat.cancel({ room }),
    after: async (town, statement) => {
      await town.web.advance("1d");
      expect(listEmails(town), statement).not.toContain("1");
    },
  });

  expect(statements).toBeGreaterThan(15);
});

test("whoever had to wait for the group still leaves it its five minutes", async () => {
  let finishAll = async () => {};

  await interruptWorker({
    before: async ({ chat, clock, transaction }) => {
      let commit = () => {};

      const isCommitted = new Promise<void>((resolve) => {
        commit = resolve;
      });

      await chat(first, none);

      // The same message once more: nothing new, but the group is locked until the app is done.
      const app = transaction(async (tx) => {
        await chat(first, { tx });
        await isCommitted;
      });

      const waiting = chat(third, none);

      await standStill();
      clock.moveTo(clock.now() + 2 * minute);

      finishAll = async () => {
        commit();
        await Promise.all([app, waiting]);
      };
    },
    other: () => finishAll(),
    after: async (town, statement) => {
      await town.web.advance("1h");

      const times = town.emails().map(({ at }) => at.getTime());
      const [one, other] = times.sort((early, late) => early - late);

      expect(listEmails(town).sort(), statement).toEqual(["1", "3"]);

      if (one !== undefined && other !== undefined) {
        expect(other - one, statement).toBeGreaterThanOrEqual(5 * minute);
      }
    },
  });
});

test("cancelled while it leaves: it may arrive, and then nobody calls it dropped", async () => {
  let said: string | undefined;

  await interruptWorker({
    before: ({ chat }) => chat(first, none),
    other: async (town) => {
      await town.chat.cancel(first);
      said = (await explain(town))?.status;
    },
    after: async (town, statement) => {
      await town.web.advance("1h");

      const status = town.emails().length === 0 ? "dropped" : "submitted";

      expect(await explain(town), statement).toMatchObject({ status });

      if (status === "submitted") {
        expect(said, statement).not.toBe("dropped");
      }
    },
  });
});

test("a cancel is never lost, whatever a worker does at that moment", async () => {
  await interruptWorker({
    before: async (town) => {
      await sendBoth(town);
      town.setCheck(fail);
    },
    other: ({ chat }) => chat.cancel(third),
    after: async (town, statement) => {
      await town.web.advance("1h");
      expect(listEmails(town).sort(), statement).toEqual(["1"]);
    },
  });
});

test("whoever saw it never gets it as an email after that", async () => {
  await interruptWorker({
    before: async (town) => {
      await sendBoth(town);
      town.setCheck(fail);
    },
    other: ({ chat }) => chat.seen(third),
    after: async (town, statement) => {
      await town.web.advance("1h");
      expect(listEmails(town).sort(), statement).toEqual(["1"]);
    },
  });
});

const stops: { name: string; stop: (town: Town) => Promise<unknown> }[] = [
  { name: "cancel", stop: ({ chat }) => chat.cancel(first) },
  { name: "seen", stop: ({ chat }) => chat.seen(first) },
  {
    name: "prefer for this notification",
    stop: ({ chat }) => chat.prefer({ to: bob, channels: { email: false } }),
  },
  {
    name: "prefer for everything",
    stop: ({ web }) => web.person({ user: bob }).prefer({ email: false }),
  },
];

test.each(stops)(
  "once $name has come back, nothing leaves any more that had not left",
  async ({ stop }) => {
    let isInTime = false;

    await interruptWorker({
      before: async (town) => {
        isInTime = false;
        await sendBoth(town);
        town.setCheck(() => false);
      },
      other: async (town) => {
        await stop(town);
        isInTime = town.naps.worker.isAsleep && town.emails().length === 0;
      },
      after: async (town, statement) => {
        town.setCheck(() => false);
        await town.web.advance("1h");

        if (isInTime) {
          expect(town.emails(), statement).toEqual([]);
        }
      },
    });
  },
);

test.each([
  { name: "for a moment", left: 30 * second, sleeps: 30 * second },
  { name: "for a month", left: day, sleeps: 30 * day },
])(
  "a worker that sleeps $name sends nothing that is useless by then",
  async ({ left, sleeps }) => {
    let isInTime = false;

    await interruptWorker({
      before: async (town) => {
        isInTime = false;
        await town.chat(first, none);
        town.clock.moveTo(town.clock.now() + day - left);
      },
      other: async ({ clock, emails }) => {
        isInTime = emails().length === 0;
        clock.moveTo(clock.now() + sleeps);
      },
      after: async (town, statement) => {
        await town.web.advance("1h");

        if (isInTime) {
          expect(town.emails(), statement).toEqual([]);
        }
      },
    });
  },
);

test("a planned message that has not left can always be moved", async () => {
  const soon = planned("2026-12-23T13:00:00Z");

  await interruptWorker({
    before: async ({ chat, clock, setCheck }) => {
      await chat(first, soon);
      await chat(third, soon);
      setCheck(fail);
      clock.moveTo(soon.at.getTime());
    },
    other: ({ chat }) => chat(third, later),
    after: async (town, statement) => {
      await town.web.advance("1h");
      expect(listEmails(town).sort(), statement).toEqual(["1"]);
      await town.web.advance("10h");
      expect(listEmails(town).sort(), statement).toEqual(["1", "3"]);
    },
  });
});

test("a bounce always wakes the channel that was not needed until then", async () => {
  let bounced: string[] = [];

  const bounce = async ({ web, emails }: Town) => {
    const [email] = emails();

    if (email === undefined || bounced.length > 0) {
      return;
    }

    const { status } = await web.confirm.email(
      { id: email.id },
      { status: "address-gone" },
    );

    // Before Pong knows the receipt, the provider has to come again.
    if (status === "recorded") {
      bounced = email.content.subject.split("+");
    }
  };

  await interruptWorker({
    before: async (town) => {
      bounced = [];
      await sendBoth(town);
      town.setCheck(fail);
    },
    other: bounce,
    after: async (town, statement) => {
      await town.web.advance("0m");
      await bounce(town);
      await town.web.advance("1h");
      expect(bounced, statement).toContain("1");
      expect(listTexts(town), statement).toEqual(bounced);
    },
  });
});
