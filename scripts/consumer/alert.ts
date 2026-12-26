import { link, memory, Pong } from "@priemskiyyy/pong";
import { slack } from "@priemskiyyy/pong-slack";
import { WebClient } from "@slack/web-api";
import type { WebClientOptions } from "@slack/web-api";

// The same for somebody who posts to Slack, with the real SDK and nobody at the other end.

const nobody: WebClientOptions = { slackApiUrl: "http://127.0.0.1:65535/api/" };

const pong = new Pong({
  store: memory(),
  channels: {
    slack: slack({
      client: (settings) =>
        new WebClient("xoxb-consumer", { ...settings, ...nobody }),
    }),
  },
  people: {
    team: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "Europe/Berlin",
        addresses: { slack: "C0ORDERS" },
      })),
  },
  plugins: [],
  mode: "live",
});

const failed = pong.notification({
  kind: "activity",
  to: "team",
  data: {},
  access: "everyone",
  channels: { slack: "now" },
  content: () => ({
    title: "Order 7 failed",
    text: "",
    opens: link("https://acme.example"),
  }),
});

const { notify, worker } = pong.serve({ orders: { failed } });
const to = { id: "ops" };

await notify.orders.failed({ to }, { tx: "none" });
await worker.run();

const [message] = await notify.orders.failed.explain({ to });

console.log(
  JSON.stringify({ outcome: message?.channels.slack.at(-1)?.outcome.status }),
);
