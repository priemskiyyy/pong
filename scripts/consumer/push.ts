import { link, memory, Pong } from "@priemskiyyy/pong";
import type { DeadAddress } from "@priemskiyyy/pong";
import { expo } from "@priemskiyyy/pong-expo";
import { createTestPong } from "@priemskiyyy/pong/testing";
import { Expo } from "expo-server-sdk";

// The same for somebody who sends pushes: with the real SDK, and with everybody's phones.

const channels = { push: expo({ client: () => new Expo() }) };

const pong = new Pong({
  store: memory(),
  channels,
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "Europe/Berlin",
        addresses: { push: [{ token: `ExponentPushToken[${id}]` }] },
        gone: async ({ address }: DeadAddress<typeof channels>) => {
          console.error(address.token);
        },
      })),
  },
  plugins: [],
  mode: "live",
});

const rang = pong.notification({
  kind: "urgent",
  to: "user",
  data: {},
  access: "everyone",
  channels: { push: "now" },
  expires: "30s",
  content: () => ({
    title: "Ann",
    text: "is calling",
    opens: link("https://acme.example/calls/1"),
  }),
});

const world = createTestPong(pong.serve({ call: { rang } }), {
  now: new Date("2026-03-02T11:00:00Z"),
  people: {
    user: [
      {
        id: "bob",
        locale: "en",
        zone: "Europe/Berlin",
        addresses: { push: [{ token: "one" }, { token: "two" }] },
      },
    ],
  },
});

await world.notify.call.rang({ to: { id: "bob" } }, { tx: "none" });
await world.advance("0m");

const phones = world.outbox.push.map(({ address }) => address.token).sort();
const urls = world.outbox.push.map(({ content }) => content.url);

console.log(JSON.stringify({ phones, url: urls[0] }));
