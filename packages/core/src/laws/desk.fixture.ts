import type { Plugin, Store } from "src/index";
import { channel, link, memory, Pong, secret, secrets } from "src/index";
import type { Mode } from "src/types/internal/Mode";
import type { Rate } from "src/types/Rate";
import { z } from "zod";

type Id = string | { workspace: string; member: string };
type ReadMembers = (ids: Id[]) => Promise<ReturnType<typeof toMember>[]>;

const access: "everyone" = "everyone";
const activity: "activity" = "activity";
const user: "user" = "user";
const now: "now" = "now";

export const toMember = (id: Id) => ({
  id,
  locale: "en",
  zone: "UTC",
  addresses: { push: "token-7", email: "somebody@example.com" },
});

const send = async (): Promise<{ status: "submitted" }> => ({
  status: "submitted",
});

/** A small app for what a plan and the pages say. Everything around it can be another one. */
export const openDesk = ({
  store = memory(),
  mode = "live",
  plugins = [],
  people = async (ids) => ids.map(toMember),
  rate,
}: {
  store?: Store<{ memory: true }>;
  mode?: Mode<{ user: ReadMembers }>;
  plugins?: Plugin[];
  people?: ReadMembers;
  rate?: Rate;
} = {}) => {
  const pong = new Pong({
    store,
    mode,
    channels: {
      push: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        send,
        ...(rate === undefined ? {} : { rate: { total: rate } }),
      }),
      email: channel({
        address: z.string(),
        content: ({ title }) => ({ subject: title }),
        send,
        secrets: "allowed",
      }),
    },
    people: { user: people },
    plugins: [
      secrets({ seal: async () => "SEALED", open: async (text) => text }),
      ...plugins,
    ],
  });

  const base = {
    kind: activity,
    to: user,
    access,
    data: { title: z.string() },
    channels: { push: now },
    content: ({ title }: { title: string }) => ({
      title,
      text: "",
      opens: link("https://app.example"),
    }),
  };

  const hello = pong.notification(base);

  return {
    /** The same people and messages, but a version that knows only this one. */
    young: () => pong.serve({ a: { hello } }),
    ...pong.serve({
      a: {
        hello,
        weekly: pong.notification({
          ...base,
          limit: { max: 1, within: "7d" },
        }),
        slow: pong.notification({ ...base, expires: "3d" }),
        together: pong.notification({
          ...base,
          group: { by: () => "all", within: "5m" },
        }),
        later: pong.notification({
          ...base,
          channels: { push: now, email: { after: "1h", unless: "seen" } },
        }),
        code: pong.notification({
          ...base,
          data: { title: z.string(), code: secret(z.string()) },
          channels: { email: now },
        }),
        broken: pong.notification({
          ...base,
          content: () => {
            throw new Error("There is no such room");
          },
        }),
      },
    }),
  };
};
