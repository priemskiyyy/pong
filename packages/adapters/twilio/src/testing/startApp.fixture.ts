import {
  link,
  memory,
  plugin,
  Pong,
  preferences,
  secret,
  secrets,
} from "@priemskiyyy/pong";
import { twilio } from "src/twilio";
import type { TwilioOptions } from "src/types/TwilioOptions";
import { z } from "zod";

const vault = {
  seal: async (plain: string) => `sealed ${plain}`,
  open: async (sealed: string) => sealed.replace("sealed ", ""),
};

/** An app that is not a test world: a store, a worker, and the real SDK. */
export const startApp = (options: Omit<TwilioOptions, "from">) => {
  const thrown: string[] = [];
  const gone: string[] = [];
  let order = 6;

  const pong = new Pong({
    store: memory(),
    channels: { sms: twilio({ from: "Acme", ...options }) },
    people: {
      user: async (ids: string[]) =>
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { sms: id },
          gone: async ({ address }: { address: string }) => {
            gone.push(address);
          },
        })),
    },
    plugins: [
      secrets(vault),
      preferences(),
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

  const opens = link("https://acme.example/orders");

  const paid = pong.notification({
    kind: "activity",
    to: "user",
    data: { order: z.number() },
    access: "everyone",
    channels: { sms: "now" },
    content: ({ order }) => ({
      title: `Order ${order} is paid`,
      text: "Thank you",
      opens,
    }),
  });

  const code = pong.notification({
    kind: "urgent",
    to: "user",
    data: { code: secret(z.string()) },
    access: "everyone",
    channels: {
      sms: { content: ({ code }) => ({ text: `${code} is your code` }) },
    },
    content: () => ({ title: "Your code", text: "", opens }),
    expires: "10m",
  });

  const { notify, worker } = pong.serve({ orders: { paid, code } });

  return {
    thrown,
    /** The numbers that the app was told to forget. */
    gone,
    confirm: pong.confirm.sms,
    /** Sends one message, and says what became of it. */
    send: async (id = "+15551234567") => {
      // The same order twice would be one message.
      order += 1;

      const paid = { to: { id }, order };

      await notify.orders.paid(paid, { tx: "none" });
      await worker.run();

      return {
        explain: async () => {
          const [found] = await notify.orders.paid.explain(paid);

          return found?.channels.sms.at(-1)?.outcome;
        },
      };
    },
    sendCode: async () => {
      await notify.orders.code(
        { to: { id: "+15551234567" }, code: "123456" },
        { tx: "none" },
      );

      await worker.run();
    },
  };
};
