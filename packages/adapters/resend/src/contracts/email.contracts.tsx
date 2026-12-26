import {
  consent,
  link,
  memory,
  pages,
  Pong,
  secret,
  secrets,
} from "@priemskiyyy/pong";
import { render, toPlainText } from "react-email";
import { Resend } from "resend";
import { resend, resendWebhook } from "src/index";
import type { ResendOptions } from "src/index";
import { z } from "zod";

const vault = {
  seal: async (plain: string) => plain,
  open: async (sealed: string) => sealed,
};

const client = () => new Resend();

const options: ResendOptions = {
  client,
  from: "Acme <hi@acme.com>",
  react: { render, toPlainText },
  template: ({ title }) => <p>{title}</p>,
};

const pong = new Pong({
  store: memory(),
  channels: { email: resend(options) },
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "UTC",
        addresses: { email: `${id}@acme.com` },
      })),
  },
  plugins: [consent({ url: "https://acme.example/leave" }), secrets(vault)],
  mode: "live",
});

const app = pages({ home: { schema: z.object({}) } }, { home: () => "/" });

const own = (email: { subject: string }) => email;

/** What an email may be. */
export const verifyEmail = () => {
  pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: {},
    channels: { email: "now" },
    content: () => ({ title: "", text: "", opens: app.home({}) }),
  });

  // Also something outside of the app, and also for news, because Resend takes a link to leave.
  pong.notification({
    kind: "news",
    to: "user",
    access: "everyone",
    data: {},
    channels: { email: "now" },
    content: () => ({ title: "", text: "", opens: link("https://a.example") }),
  });

  // Only the person sees it, so it may carry a code.
  pong.notification({
    kind: "urgent",
    to: "user",
    access: "everyone",
    data: { code: secret(z.string()) },
    channels: {
      email: { content: ({ code }) => ({ subject: "", body: <b>{code}</b> }) },
    },
    expires: "10m",
    content: () => ({ title: "", text: "", opens: app.home({}) }),
  });

  pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: {},
    channels: {
      email: {
        // @ts-expect-error HTML that is ready: write it in React, so that nobody forgets to escape
        content: () => ({ subject: "", body: "<p>Hello</p>" }),
      },
    },
    content: () => ({ title: "", text: "", opens: app.home({}) }),
  });

  pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: {},
    channels: {
      email: {
        // @ts-expect-error an email that says nothing
        content: () => own({ subject: "" }),
      },
    },
    content: () => ({ title: "", text: "", opens: app.home({}) }),
  });
};

/** What `resend()` needs. */
export const verifyOptions = () => {
  resend({ ...options, rate: "2/s" });

  // @ts-expect-error a client that is there before anybody sends something, so a computer without a key could not even start
  resend({ ...options, client: client() });

  // @ts-expect-error not how fast
  resend({ ...options, rate: "fast" });
};

/** Who hears what Resend says. */
export const verifyWebhook = () => {
  resendWebhook({ client, secret: "", confirm: pong.confirm.email });

  // @ts-expect-error nobody would check who is talking
  resendWebhook({ client, confirm: pong.confirm.email });

  // @ts-expect-error all channels, and not the one that is meant
  resendWebhook({ client, secret: "", confirm: pong.confirm });

  // @ts-expect-error a secret that may be missing in production
  resendWebhook({ client, secret: process.env.A, confirm: pong.confirm.email });
};
