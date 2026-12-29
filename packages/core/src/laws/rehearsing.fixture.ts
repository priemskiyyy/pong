import { development } from "src/development";
import type { Decision } from "src/index";
import {
  channel,
  link,
  memory,
  plugin,
  Pong,
  secret,
  secrets,
} from "src/index";
import { findPort } from "src/laws/page.fixture";
import { vault } from "src/sample/vault";
import { vi } from "vitest";
import { z } from "zod";

const access: "everyone" = "everyone";
const activity: "activity" = "activity";
const user: "user" = "user";

/** An app in development, with its worker and its page, and a provider that must never hear of anything. */
export const rehearse = async ({
  html = "<p>Hi</p>",
  store = memory(),
  load = async () => {},
}: {
  html?: string;
  store?: ReturnType<typeof memory>;
  /** What happens before anybody knows who somebody is. */
  load?: () => Promise<void>;
} = {}) => {
  const provider = vi.fn();
  const port = await findPort();
  const lunch = Date.now() + 2 * 3_600_000;

  vi.spyOn(console, "info").mockImplementation(() => {});

  const reach = async (message: object): Promise<never> => {
    provider(message);

    throw new Error("Something left the computer");
  };

  const email = channel({
    address: z.string(),
    content: ({ title, text }) => ({ subject: title, text }),
    render: ({ subject, text }) => ({ subject, text, html }),
    send: reach,
    batch: { max: 100, send: reach },
    confirms: "webhook",
    secrets: "allowed",
  });

  const push = channel({
    address: z.string(),
    content: ({ title, text }) => ({ title, body: text }),
    send: reach,
  });

  const pong = new Pong({
    store,
    channels: { email, push },
    people: {
      user: async (ids: string[]) => {
        await load();

        return ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { email: `${id}@example.com`, push: id },
        }));
      },
    },
    plugins: [
      secrets(vault),
      plugin({
        name: "lunch",
        before: ({ now, notification }): Decision => {
          if (notification.name !== "a.lunch" || now.getTime() >= lunch) {
            return { status: "go" };
          }

          return { status: "wait", until: new Date(lunch) };
        },
      }),
    ],
    mode: development({ port }),
  });

  const describe = {
    kind: activity,
    to: user,
    access,
    data: { title: z.string() },
  };

  const content = ({ title }: { title: string }) => ({
    title,
    text: "Nice to see you",
    opens: link("https://acme.example/hello"),
  });

  const { notify, worker } = pong.serve({
    a: {
      welcome: pong.notification({
        ...describe,
        channels: { email: "now" },
        content,
      }),
      reminder: pong.notification({
        ...describe,
        channels: { push: "now", email: { after: "1h", unless: "seen" } },
        content,
      }),
      code: pong.notification({
        ...describe,
        data: { title: z.string(), code: secret(z.string()) },
        channels: {
          email: { content: ({ code }) => ({ subject: "Code", text: code }) },
        },
        content,
      }),
      broken: pong.notification({
        ...describe,
        channels: { push: "now" },
        content: () => {
          throw new Error("There is no such room");
        },
      }),
      lunch: pong.notification({
        ...describe,
        channels: { push: "now" },
        content,
      }),
      hidden: pong.notification({
        ...describe,
        channels: { push: "now" },
        access: () => false,
        content,
      }),
    },
  });

  const started = await worker.start();

  return { notify, worker, provider, port, started };
};
