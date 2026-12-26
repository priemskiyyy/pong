import { note } from "src/contracts/note.fixture";
import { notification, room } from "src/sample/pong";
import { base } from "src/contracts/base.fixture";
import type { UserId } from "src/sample/ids/UserId";
import { link, Pong } from "src/index";
import type { Channel } from "src/types/Channel";

declare const flags: { hasSms: boolean; hasFax: boolean };

declare const push: Channel<string, { title: string; body: string }>;

const mobile = new Pong({
  ...base,
  channels: { mobile: push },
  people: {
    user: async (ids: UserId[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "UTC",
        addresses: { mobile: "" },
      })),
  },
  plugins: [],
});

export const verifyReach = () => {
  notification({
    ...note,
    channels: { push: "now", ...(flags.hasSms ? { sms: "now" } : {}) },
  });

  notification({
    ...note,
    // @ts-expect-error a channel behind a flag has to exist too
    channels: { push: "now", ...(flags.hasFax ? { fax: "now" } : {}) },
  });

  notification({ ...note, to: "team", channels: { slack: "now" } });

  notification({
    ...note,
    channels: {
      // @ts-expect-error no such channel
      psuh: "now",
    },
  });

  notification({
    ...note,
    channels: {
      push: "now",
      // @ts-expect-error no such channel, next to one that exists
      slak: "now",
    },
  });

  notification({
    ...note,
    to: "team",
    channels: {
      // @ts-expect-error a team has no email
      email: "now",
    },
  });

  notification({
    ...note,
    to: "team",
    channels: {
      slack: "now",
      // @ts-expect-error a team has Slack, and still no email
      email: "now",
    },
  });

  mobile.notification({
    ...note,
    channels: { mobile: "now" },
    content: () => ({
      title: "",
      text: "",
      // @ts-expect-error nobody knows if this channel can open a link
      opens: link("https://acme.example"),
    }),
  });

  notification({
    kind: "activity",
    to: "guest",
    data: { room },
    access: "everyone",
    channels: {
      email: "now",
      // @ts-expect-error a guest has no push
      push: "now",
    },
    content: () => ({
      title: "",
      text: "",
      // @ts-expect-error and a push that is listed still opens no link
      opens: link("https://acme.example"),
    }),
  });
};
