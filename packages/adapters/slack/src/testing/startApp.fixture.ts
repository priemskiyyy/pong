import { consent, link, memory, plugin, Pong } from "@priemskiyyy/pong";
import { slack } from "src/slack";
import type { SlackContent } from "src/types/SlackContent";
import type { SlackOptions } from "src/types/SlackOptions";
import { z } from "zod";

/** An app that is not a test world: a store, a worker, and the real SDK. */
export const startApp = (
  client: SlackOptions["client"],
  {
    title = "Order 7 is paid",
    text = "Ann paid 20 euros",
  }: { title?: string; text?: string } = {},
) => {
  const thrown: string[] = [];
  let order = 6;

  const pong = new Pong({
    store: memory(),
    channels: { slack: slack({ client }) },
    people: {
      team: async (ids: string[]) =>
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { slack: id },
        })),
    },
    plugins: [
      consent({ url: "https://acme.example/leave" }),
      plugin({
        name: "listening",
        after: (event) => {
          if (event.type === "threw") {
            thrown.push(`${event.error}`);
          }
        },
      }),
    ],
    mode: "live",
  });

  const opens = link("https://acme.example/orders/7?from=slack&for=team");

  const own: SlackContent = {
    text: "Order 7",
    blocks: [{ type: "header", text: { type: "plain_text", text: "Order 7" } }],
  };

  const paid = pong.notification({
    kind: "activity",
    to: "team",
    data: { order: z.number() },
    access: "everyone",
    channels: { slack: "now" },
    content: () => ({ title, text, opens }),
  });

  const packed = pong.notification({
    kind: "activity",
    to: "team",
    data: {},
    access: "everyone",
    channels: { slack: { content: () => own } },
    content: () => ({ title, text, opens }),
  });

  const { notify, worker } = pong.serve({ orders: { paid, packed } });

  return {
    thrown,
    worker,
    /** Sends one message with the common words, and says what became of it. */
    send: async (channel = "C0ORDERS") => {
      // The same order twice would be one message.
      order += 1;

      await notify.orders.paid({ to: { id: channel }, order }, { tx: "none" });
      await worker.run();

      const [newest] = await notify.orders.paid.explain({
        to: { id: channel },
        order,
      });

      return newest?.channels.slack.at(-1)?.outcome;
    },
    /** One that has blocks of its own. */
    sendBlocks: async () => {
      await notify.orders.packed({ to: { id: "C0ORDERS" } }, { tx: "none" });
      await worker.run();
    },
  };
};
