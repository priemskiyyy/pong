import { link, memory, Pong } from "@priemskiyyy/pong";
import type { DeadAddress } from "@priemskiyyy/pong";
import { expo } from "src/expo";
import { startExpo } from "src/testing/startExpo.fixture";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const phone = { token: "ExponentPushToken[phone]" };
const tablet = { token: "ExponentPushToken[tablet]" };
const bob = { id: "bob" };

// Only the clock is held, so that nobody waits for a quarter of an hour.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-03-02T11:00:00Z") });
});

afterEach(() => {
  vi.useRealTimers();
});

/** An app that is not a test world: a store, a worker, the real SDK, and a list of phones that shrinks. */
const startApp = () => {
  const server = startExpo();
  const channels = { push: expo({ client: server.client }) };
  let phones = [phone, tablet];

  const pong = new Pong({
    store: memory(),
    channels,
    people: {
      user: async (ids: string[]) =>
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { push: phones },
          gone: async ({ address }: DeadAddress<typeof channels>) => {
            phones = phones.filter(({ token }) => token !== address.token);
          },
        })),
    },
    plugins: [],
    mode: "live",
  });

  const rang = pong.notification({
    kind: "activity",
    to: "user",
    data: {},
    access: "everyone",
    channels: { push: "now" },
    content: () => ({
      title: "Ann",
      text: "is calling",
      opens: link("https://acme.example"),
    }),
  });

  const { notify, worker } = pong.serve({ call: { rang } });

  return {
    ...server,
    worker,
    send: () => notify.call.rang({ to: bob }, { tx: "none" }),
    listPhones: () => phones,
    explain: async () => {
      const [found] = await notify.call.rang.explain({ to: bob });

      return found?.channels.push.at(-1)?.outcome;
    },
  };
};

test("Expo knows at once that a token is dead: the app deletes it, and the other phone rings", async () => {
  const { send, worker, behave, listPhones, taken, explain } = startApp();

  behave("address-gone", phone.token);
  await send();
  await worker.run();

  expect(listPhones()).toEqual([tablet]);
  expect(taken.map(({ to }) => to)).toEqual([tablet.token]);
  expect(await explain()).toEqual({ status: "submitted", id: "receipt-1" });
});

test("Expo only knows it from the receipts: the app deletes the tokens a quarter of an hour later, and the push failed", async () => {
  const { send, worker, tell, listPhones, explain } = startApp();

  tell({ status: "address-gone" }, phone.token);
  tell({ status: "address-gone" }, tablet.token);
  await send();

  const { next } = await worker.run();

  expect(next).toEqual(new Date("2026-03-02T11:15:00Z"));
  expect(listPhones()).toEqual([phone, tablet]);
  expect(await explain()).toMatchObject({ status: "submitted" });

  vi.setSystemTime(new Date("2026-03-02T11:15:00Z"));

  expect(await worker.run()).toEqual({ next: null });
  expect(listPhones()).toEqual([]);
  expect(await explain()).toEqual({ status: "failed", reason: "address-gone" });
});
