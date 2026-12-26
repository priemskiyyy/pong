import { Resend } from "resend";
import { startApp } from "src/testing/startApp.fixture";
import { startResend } from "src/testing/startResend.fixture";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const START = Date.parse("2026-03-02T11:00:00Z");

let server: Awaited<ReturnType<typeof startResend>>;
let key: string | undefined;

beforeEach(async () => {
  server = await startResend();
  key = undefined;
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  vi.stubEnv("RESEND_API_KEY", undefined);
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  await server.close();
});

const readKey = async () => {
  if (key === undefined) {
    throw new Error("The vault is closed");
  }

  return key;
};

const clients = [
  {
    name: "there is no key",
    client: () => new Resend(key, { baseUrl: server.url }),
    why: "Error: The client of Resend cannot be made. Is its key right?",
  },
  {
    name: "the key cannot be fetched",
    client: () => new Resend(readKey, { baseUrl: server.url }),
    why: "Error: Resend cannot be asked, because the function that brings the key failed",
  },
];

/** A minute later, somebody has set the key. */
const repair = () => {
  key = "re_test";
  vi.setSystemTime(START + 60_000);
};

// Nothing left, so nothing may be claimed or frozen. Everything is asked again when it really goes.
describe.each(clients)("$name", ({ client, why }) => {
  test("the email waits, somebody hears why, and it goes once there is one", async () => {
    const { send, worker, errors, explain } = startApp(client);

    await send("ann", "bob");
    await worker.run();

    expect(await explain("ann")).toMatchObject({ status: "pending" });
    expect(errors).toEqual([why]);

    repair();
    await worker.run();

    expect(await explain("ann")).toMatchObject({ status: "submitted" });
    expect(server.taken).toHaveLength(2);
  });

  test("whoever is cancelled in the meantime gets nothing", async () => {
    const { send, worker, cancel } = startApp(client);

    await send("ann", "bob");
    await worker.run();
    await cancel("ann");
    repair();
    await worker.run();

    expect(server.taken.map(({ to }) => to)).toEqual(["bob@example.com"]);
  });

  test("whoever may not see it any more gets nothing", async () => {
    const { send, worker, hide, explain } = startApp(client);

    await send("ann");
    await worker.run();
    hide();
    repair();
    await worker.run();

    expect(server.taken).toEqual([]);
    expect(await explain("ann")).toEqual({ status: "dropped", by: "access" });
  });

  test("nobody ever sets it: the email is too late, and nobody says that it may have arrived", async () => {
    const { send, worker, explain } = startApp(client);

    await send("ann");
    await worker.run();
    vi.setSystemTime(START + 2 * 3_600_000);
    await worker.run();

    expect(await explain("ann")).toEqual({ status: "dropped", by: "expired" });
  });
});

test("a key that was pasted with a line break: somebody hears that it is wrong, but not the key", async () => {
  const { send, worker, errors, explain } = startApp(
    () => new Resend("re_secret\nFROM=hi@acme.com", { baseUrl: server.url }),
  );

  await send("ann");
  await worker.run();

  expect(errors).toEqual([
    "Error: The client of Resend cannot be made. Is its key right?",
  ]);
  expect(await explain("ann")).toMatchObject({ status: "pending" });
});
