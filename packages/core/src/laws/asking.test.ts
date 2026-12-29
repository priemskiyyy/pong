import { channel, memory, Pong } from "src/index";
import type { Confirmation } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none } from "src/laws/people.fixture";
import { createSignal } from "src/laws/signal.fixture";
import { postPeople } from "src/laws/small.fixture";
import { waitFor } from "src/laws/waitFor.fixture";
import type { Duration } from "src/types/Duration";
import type { StoredDelivery } from "src/types/StoredDelivery";
import { afterEach, expect, test, vi } from "vitest";
import { z } from "zod";

const MANY = 100;

type Find = () => Promise<StoredDelivery[]>;

const sleep = (duration: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, duration);
  });

/** Real workers and a real clock. `find` stands before the question who has none yet. */
const startAsking = ({
  check = async (ids) =>
    ids.map((id) => ({ id, confirmation: { status: "delivered" } })),
  find = (run) => run(),
  after = "0.05s",
}: {
  check?: (
    ids: string[],
  ) => Promise<{ id: string; confirmation: Confirmation }[]>;
  find?: (run: Find) => Promise<StoredDelivery[]>;
  after?: Duration;
}) => {
  const inside = memory()["~pong"];
  const sent: string[] = [];
  let looks = 0;

  const store: ReturnType<typeof memory> = {
    "~pong": {
      ...inside,
      transaction: async (run) =>
        inside.transaction(async (transaction) => {
          const { deliveries } = transaction;

          return run({
            ...transaction,
            deliveries: {
              ...deliveries,
              unconfirmed: async (which) => {
                looks += 1;

                // A worker that never rests would need all the memory of this process, and never let a test end.
                if (looks > MANY) {
                  await new Promise(() => {});
                }

                return find(() => deliveries.unconfirmed(which));
              },
            },
          });
        }),
    },
  };

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: async ({ key }) => {
      sent.push(key);

      return { status: "submitted", id: key };
    },
    confirms: {
      after,
      check: (messages) => check(messages.map(({ id }) => id)),
    },
  });

  const app = new Pong({
    store,
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: "live",
  });

  const note = app.notification({ ...hello, channels: { post: "now" } });
  const { notify, worker } = app.serve({ a: { note } });

  return {
    worker,
    sent,
    send: (n: number) => notify.a.note({ to: bob, n }, none),
    readStatus: async (n: number) => {
      const [found] = await notify.a.note.explain({ to: bob, n });

      return found?.channels.post.at(-1)?.outcome.status;
    },
    /** A worker that runs until this is over. */
    workDuring: async (wait: () => Promise<void>) => {
      const running = await worker.start();

      if (running.status === "failed") {
        throw running.error;
      }

      await wait();
      await running.stop();
    },
  };
};

afterEach(() => {
  vi.useRealTimers();
});

test("Vercel: run() says when to come back for the receipts, and waits for what the provider answers", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });

  const { worker, send, readStatus } = startAsking({
    after: "1s",
    // Longer than a worker rests.
    check: async (ids) => {
      await sleep(300);

      return ids.map((id) => ({ id, confirmation: { status: "delivered" } }));
    },
  });

  await send(1);

  const { next } = await worker.run();

  expect(next).toBeInstanceOf(Date);
  expect(await readStatus(1)).toBe("submitted");

  vi.advanceTimersByTime(1000);

  expect(await worker.run()).toEqual({ next: null });
  expect(await readStatus(1)).toBe("delivered");
});

test("the provider takes long to answer about receipts: a code does not wait for that", async () => {
  const isAsked = createSignal();
  const released = createSignal();

  const { worker, send, sent } = startAsking({
    check: async () => {
      isAsked.give();
      await released.given;

      return [];
    },
  });

  await send(1);

  const running = await worker.start();

  await isAsked.given;
  await send(2);

  await waitFor(() => {
    expect(sent).toHaveLength(2);
  });

  released.give();

  if (running.status === "running") {
    await running.stop();
  }
});

test("the store fails whenever somebody looks for receipts: that is heard, and the worker rests", async () => {
  const noise = vi.spyOn(console, "error").mockImplementation(() => {});

  const find = vi.fn(async () => {
    throw new Error("The store has a problem");
  });

  const { send, workDuring, sent } = startAsking({ find });

  for (const n of [1, 2]) {
    await send(n);
    await workDuring(async () => {
      await waitFor(() => {
        expect(sent).toHaveLength(n);
        expect(noise).toHaveBeenCalledTimes(n);
      });
      // It could look a few more times.
      await sleep(500);
    });
  }

  // One worker each time, and each of them looks once.
  expect(find).toHaveBeenCalledTimes(2);
  expect(noise).toHaveBeenCalledTimes(2);
  expect(sent).toHaveLength(2);
});

test("somebody else has it locked for long: the worker rests between its looks", async () => {
  const looks: number[] = [];

  const { send, workDuring } = startAsking({
    find: async () => {
      looks.push(performance.now());

      return [];
    },
  });

  await send(1);
  await workDuring(() =>
    waitFor(() => {
      expect(looks.length).toBeGreaterThan(5);
    }),
  );

  const [first = 0, , , , , sixth = 0] = looks;

  // About five looks a second, and never fifteen.
  expect(sixth - first).toBeGreaterThan(5_000 / 15);
});
