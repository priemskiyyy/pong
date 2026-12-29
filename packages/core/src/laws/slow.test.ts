import { channel, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none, toUser } from "src/laws/people.fixture";
import { createSignal } from "src/laws/signal.fixture";
import { waitFor } from "src/laws/waitFor.fixture";
import { waitBefore } from "src/races/app/waitBefore";
import type { UserId } from "src/sample/ids/UserId";
import type { Answer } from "src/types/Answer";
import { expect, test, vi } from "vitest";
import { z } from "zod";

const sleep = (duration: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, duration);
  });

/** `memory()`, in which something can happen before every statement, as on the way to a real database. */
const createStore = (
  step: (label: string) => Promise<void>,
): ReturnType<typeof memory> => {
  const inside = memory()["~pong"];

  return {
    "~pong": {
      ...inside,
      transaction: async (run) =>
        inside.transaction(async (tx) => run(waitBefore(tx, step))),
    },
  };
};

const createChannel = (send: () => Promise<Answer>) =>
  channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send,
  });

const people = {
  user: async (ids: UserId[]) =>
    ids.map((id) => ({
      id,
      locale: "en",
      zone: "UTC",
      addresses: { push: `${id}`, sms: `${id}` },
    })),
};

test("Vercel: the push is refused at the moment when the worker looks what is next, and the sms that waited for it still goes", async () => {
  const isRefused = createSignal();
  const send = vi.fn(async (): Promise<Answer> => ({ status: "submitted" }));
  let isOnItsWay = false;

  const own = new Pong({
    // After it read what waits, and before it reads the speed of the channels.
    store: createStore(async (label) => {
      if (label === "read the pace" && isOnItsWay) {
        isOnItsWay = false;
        isRefused.give();
        await sleep(30);
      }
    }),
    channels: {
      push: createChannel(async () => {
        isOnItsWay = true;
        await isRefused.given;

        return { status: "rejected", reason: "refused" };
      }),
      sms: createChannel(send),
    },
    people,
    plugins: [],
    mode: "live",
  });

  const code = own.notification({
    ...hello,
    channels: { push: "now", sms: { unless: "push" } },
  });

  const { notify, worker } = own.serve({ a: { code } });

  await notify.a.code({ to: bob, n: 1 }, none);

  expect(await worker.run()).toEqual({ next: null });
  expect(send).toHaveBeenCalledOnce();
});

test("a thousand messages are leaving on another channel, as fast as they are taken: a code does not wait for them", async () => {
  const log: string[] = [];

  const own = new Pong({
    store: createStore(() => sleep(0)),
    channels: {
      push: createChannel(async () => ({ status: "submitted" })),
      sms: createChannel(async () => ({ status: "submitted" })),
    },
    people,
    plugins: [
      plugin({
        name: "watching",
        after: (event) => {
          if (event.type === "outcome") {
            log.push(event.channel);
          }
        },
      }),
    ],
    mode: "live",
  });

  const update = own.notification({ ...hello, channels: { push: "now" } });

  const code = own.notification({
    ...hello,
    kind: "urgent",
    channels: { sms: "now" },
  });

  const { notify, worker } = own.serve({ a: { update, code } });

  const everybody = Array.from({ length: 1_000 }, (_, index) =>
    toUser(`u${index}`),
  );

  await notify.a.update({ to: everybody, n: 1 }, none);

  const running = await worker.start();

  await waitFor(() => expect(log).not.toHaveLength(0));

  const before = log.length;

  await notify.a.code({ to: bob, n: 1 }, none);
  await waitFor(() => expect(log).toContain("sms"));

  if (running.status === "running") {
    await running.stop();
  }

  // As many as are on their way at the same time, a few times.
  expect(log.indexOf("sms") - before).toBeLessThan(60);
}, 60_000);
