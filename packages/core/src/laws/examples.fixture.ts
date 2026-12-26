import { development } from "src/development";
import {
  channel,
  consent,
  entity,
  link,
  memory,
  Pong,
  plugin,
  secret,
  secrets,
} from "src/index";
import { vi } from "vitest";
import { z } from "zod";

type Person = {
  id: string;
  locale: string;
  zone: string;
  addresses: { email: string; push: string };
};

export const toPerson = (id: string, locale: string): Person => ({
  id,
  locale,
  zone: "UTC",
  addresses: { email: `${id}@example.com`, push: id },
});

const activity: "activity" = "activity";
const user: "user" = "user";

export const people = {
  user: [toPerson("bob", "en"), toPerson("olena", "uk")],
};
export const room = { id: "r1", name: "Design" };

const isPrivate: "allowed" = "allowed";

/** An app where everything that reaches the world outside says so. */
export const startApp = ({
  write = () => "Hello",
  isNosy = true,
}: {
  write?: (locale: string, count: number) => string;
  /** One of its plugins asks the world outside. */
  isNosy?: boolean;
} = {}) => {
  const touched = vi.fn();

  const touch = (what: string) => async (): Promise<never> => {
    touched(what);

    throw new Error(`Nobody should have touched ${what}`);
  };

  const rooms = entity({
    id: z.string(),
    load: async (_ids: string[]): Promise<{ id: string; name: string }[]> =>
      touch("load")(),
  });

  const pong = new Pong({
    store: memory(),
    mode: development(),
    channels: {
      email: channel({
        address: z.string(),
        content: ({ title, text, unsubscribe }) => ({
          subject: title,
          text: `${text} ${unsubscribe ?? "forever"}`,
        }),
        send: touch("email"),
        secrets: isPrivate,
      }),
      push: channel({
        address: z.string(),
        content: ({ title, text }) => ({ title, body: text }),
        send: touch("push"),
      }),
    },
    people: {
      user: async (_ids: string[]): Promise<Person[]> => touch("people")(),
    },
    plugins: [
      consent({ url: "https://app.example/leave" }),
      secrets({ seal: touch("seal"), open: touch("open") }),
      ...(isNosy ? [plugin({ name: "nosy", before: touch("a plugin") })] : []),
    ],
  });

  const served = pong.serve({
    a: {
      said: pong.notification({
        kind: activity,
        to: user,
        data: { room: rooms, text: z.string() },
        access: touch("access"),
        channels: { push: "now", email: "now" },
        group: { by: ({ room }) => room, within: "1m" },
        content: ({ to, room, text, count }) => ({
          title: `${write(to.locale, count)} ${room.name}`,
          text: count === 1 ? text : `${count} messages`,
          opens: link("https://app.example/a"),
        }),
      }),
      code: pong.notification({
        kind: activity,
        to: user,
        data: { code: secret(z.string()) },
        access: "everyone",
        channels: {
          email: { content: ({ code }) => ({ subject: code, text: "" }) },
          push: "now",
        },
        content: (message) => ({
          title: "Your code",
          text: Object.keys(message).sort().join(),
          opens: link("https://app.example/a"),
        }),
      }),
      news: pong.notification({
        kind: "news",
        to: user,
        data: { issue: z.number() },
        access: "everyone",
        channels: { email: "now" },
        content: ({ issue }) => ({
          title: `Issue ${issue}`,
          text: "Goodbye",
          opens: link("https://app.example/a"),
        }),
      }),
    },
  });

  return { served, touched };
};
