import { Resend } from "resend";
import { startApp } from "src/testing/startApp.fixture";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// Against the real Resend, and only to the addresses that it has for tests. Six emails for each run.

const key = process.env.RESEND_API_KEY;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.now() });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Hears what Resend says, and whether it had seen the request before. It can also lose the answer on its way. */
const listen = () => {
  const { fetch } = globalThis;
  const answers: { status: number; isRepeated: boolean; body: string }[] = [];
  let isCut = false;

  vi.stubGlobal("fetch", async (...request: Parameters<typeof fetch>) => {
    const response = await fetch(...request);

    answers.push({
      status: response.status,
      isRepeated: response.headers.get("idempotent-replayed") === "true",
      body: await response.clone().text(),
    });

    if (isCut) {
      throw new TypeError("The connection broke after Resend had answered");
    }

    return response;
  });

  return {
    answers,
    cut: () => {
      isCut = true;
    },
    repair: () => {
      isCut = false;
    },
  };
};

const start = ({
  from = "Pong <onboarding@resend.dev>",
  getAddress = (id: string) => `delivered+${id}@resend.dev`,
} = {}) => {
  if (key === undefined) {
    throw new Error(
      "RESEND_API_KEY is missing. It only has to be able to send",
    );
  }

  return {
    ...listen(),
    ...startApp(() => new Resend(key), { from, getAddress }),
  };
};

const waitForNextTry = () => {
  vi.setSystemTime(Date.now() + 60_000);
};

test("the answer gets lost: Resend is asked again with the same key, and has sent it once", async () => {
  const { send, worker, explain, answers, cut, repair } = start();

  cut();
  await send("ann");
  await worker.run();

  expect(await explain("ann")).toMatchObject({ status: "pending" });

  repair();
  waitForNextTry();
  await worker.run();

  const [first, second] = answers;

  expect(first).toMatchObject({ status: 200, isRepeated: false });
  expect(second).toEqual({ ...first, isRepeated: true });
  expect(await explain("ann")).toMatchObject({ status: "submitted" });
});

test("the same for a batch, and only the address that is none is refused", async () => {
  const { send, worker, explain, answers, cut, repair } = start({
    getAddress: (id) => {
      if (id === "bob") {
        return "this is no address";
      }

      return `delivered+${id}@resend.dev`;
    },
  });

  cut();
  await send("ann", "bob", "cleo");
  await worker.run();
  repair();
  waitForNextTry();
  await worker.run();

  const [first, second] = answers;

  expect(second).toEqual({ ...first, isRepeated: true });
  expect(await explain("ann")).toMatchObject({ status: "submitted" });
  expect(await explain("bob")).toEqual({ status: "failed", reason: "refused" });
  expect(await explain("cleo")).toMatchObject({ status: "submitted" });
});

test("an email with a file goes alone, next to the batch of the others", async () => {
  const { sendReceipt, worker, errors, explain, answers } = start();

  await sendReceipt("ann", "file", "cleo");
  await worker.run();

  expect(errors).toEqual([]);
  expect(answers.map(({ status }) => status)).toEqual([200, 200]);

  for (const id of ["ann", "file", "cleo"]) {
    expect(await explain(id, "receipt")).toMatchObject({ status: "submitted" });
  }
});

test.each([
  { name: "one email", ids: ["ann"] },
  { name: "a batch", ids: ["ann", "bob"] },
])(
  "$name from a domain that is not verified waits, and somebody hears why",
  async ({ ids }) => {
    const { send, worker, errors, explain, answers } = start({
      from: "Pong <hi@example.com>",
    });

    await send(...ids);
    await worker.run();

    expect(await explain("ann")).toMatchObject({ status: "pending" });
    expect(errors.join()).toContain("Is its domain verified");

    waitForNextTry();
    await worker.run();

    // Otherwise it would hear the old "no" for a day, also after somebody has repaired it.
    expect(answers.map(({ isRepeated }) => isRepeated)).toEqual([false, false]);
  },
);
