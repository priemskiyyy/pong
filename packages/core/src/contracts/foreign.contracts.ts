import { base } from "src/contracts/base.fixture";
import { note } from "src/contracts/note.fixture";
import type { UserId } from "src/sample/ids/UserId";
import { people } from "src/sample/people";
import { notification, pong } from "src/sample/pong";
import { channel, Pong, secret } from "src/index";
import { z } from "zod";

const plain = new Pong({ ...base, people, plugins: [] });

/** The same words as the sample app, but its `sms` may not carry a code, and wants other content. */
const quiet = new Pong({
  ...base,
  people,
  channels: {
    ...base.channels,
    sms: channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      send: async () => ({ status: "submitted" }),
    }),
  },
  plugins: [],
});

/** The same channels, but it reads its users in another way. */
const other = new Pong({
  ...base,
  people: {
    user: async (ids: UserId[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "UTC",
        addresses: { email: null },
      })),
  },
  plugins: [],
});

declare const flags: { isUrgent: boolean; isTeam: boolean };

/** A notification that another Pong made has to fit the one that serves it. */
export const verifyForeign = () => {
  const update = notification({ ...note, channels: { push: "now" } });

  const text = notification({ ...note, channels: { sms: "now" } });

  const news = notification({
    ...note,
    kind: "news",
    channels: { email: "now" },
  });

  const code = notification({
    ...note,
    data: { code: secret(z.string()) },
    channels: { email: "now" },
  });

  const pressing = notification({
    ...note,
    kind: flags.isUrgent ? "urgent" : "activity",
    channels: { push: "now" },
  });

  const shared = notification({
    ...note,
    to: flags.isTeam ? "team" : "user",
    channels: { push: "now" },
  });

  // @ts-expect-error urgent or not: whether it may wait and be grouped would be open
  pong.serve({ chat: { pressing } });
  // @ts-expect-error a user or a team: who has the address would be open
  pong.serve({ chat: { shared } });

  pong.serve({ chat: { update, text, news, code } });
  plain.serve({ chat: { update, text } });

  // @ts-expect-error news, but this Pong has no consent()
  plain.serve({ chat: { news } });
  // @ts-expect-error a secret, but this Pong has no secrets()
  plain.serve({ chat: { code } });
  // @ts-expect-error its sms takes other content, and may not carry a code
  quiet.serve({ chat: { text } });
  // @ts-expect-error its users have no phone and no push, so they are other people
  other.serve({ chat: { update } });
  // @ts-expect-error a function that looks like one is not a notification
  pong.serve({ chat: { update: () => {} } });
};
