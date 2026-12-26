import { createPongReact } from "src/createPongReact";
import type { served } from "src/laws/desk.fixture";
import { listSettings } from "src/listSettings";
import type { InboxView } from "src/types/InboxView";
import type { Settings } from "src/types/Settings";
import type { SettingsChange } from "src/types/SettingsChange";
import type { SettingsWords } from "src/types/SettingsWords";
import type { SwitchList } from "src/types/SwitchList";

type Bobs = Settings<typeof served, "user">;

const options = { url: "/pong", open: (link: string) => link };

const { useInbox, useSettings, refresh, reset } = createPongReact<
  typeof served,
  "user"
>(options);

/** What somebody can read, tap and forget to write on the screens of the app. */
export const screens = () => {
  const view = useSettings();
  const inbox: InboxView = useInbox();

  refresh();
  reset();

  // @ts-expect-error Nobody knows the switches yet.
  const early = view.settings;

  if (view.status !== "ready" || inbox.status !== "ready") {
    return null;
  }

  const { settings, change } = view;
  const isOn: boolean = settings.each.chat.newMessage.push;
  const { all } = settings;
  const channels: { push: boolean; email: boolean; inbox: boolean } = all;

  // @ts-expect-error A mention never goes to the inbox.
  const mentioned = settings.each.chat.mention.inbox;
  // @ts-expect-error A call is urgent, and nobody can switch it off.
  const { call } = settings.each.chat;
  // @ts-expect-error That one is for a team, and not for a person.
  const { orders } = settings.each;
  // @ts-expect-error Nothing goes to this person over Slack.
  const { slack } = settings.all;

  const quiet: SettingsChange<Bobs> = {
    all: { push: false },
    each: { chat: { newMessage: { email: false } } },
  };

  const saving = change(quiet);

  // @ts-expect-error A switch has two positions.
  change({ all: { push: "off" } });
  // @ts-expect-error There is no such notification.
  change({ each: { chat: { newMesage: { push: false } } } });

  // @ts-expect-error The dot on a message is a time, and not a yes or no.
  const isSeen: boolean = inbox.items[0]?.seen;

  if (inbox.more.status === "ready") {
    inbox.more.load();
  }

  // @ts-expect-error Whether there is more, only its status says.
  inbox.more.load();

  const wrong = [early, mentioned, call, orders, slack, isSeen];

  return { isOn, channels, saving, wrong };
};

const all = { push: "Push", email: "Email", inbox: "In the app" };

const WORDS = {
  all,
  each: { chat: { newMessage: "New messages", mention: "Mentions" } },
} satisfies SettingsWords<typeof served, "user">;

export const withoutTitle = {
  all,
  each: {
    // @ts-expect-error The settings screen has forgotten the mentions.
    chat: { newMessage: "New messages" },
  },
} satisfies SettingsWords<typeof served, "user">;

export const withoutChannel = {
  // @ts-expect-error The settings screen has forgotten the emails.
  all: { push: "Push", inbox: "In the app" },
  each: { chat: { newMessage: "New messages", mention: "Mentions" } },
} satisfies SettingsWords<typeof served, "user">;

export const withOldOne = {
  all,
  each: {
    chat: {
      newMessage: "New messages",
      mention: "Mentions",
      // @ts-expect-error The server does not have this one any more.
      sticker: "Stickers",
    },
  },
} satisfies SettingsWords<typeof served, "user">;

export const listed = (): SwitchList | null => {
  const view = useSettings();

  if (view.status !== "ready") {
    return null;
  }

  // @ts-expect-error A list without the mentions has forgotten them as well.
  listSettings(view, { all, each: { chat: { newMessage: "New" } } });

  return listSettings(view, WORDS);
};

// @ts-expect-error The app has users and teams, and no drivers.
export type Drivers = Settings<typeof served, "driver">;

export const withoutNavigation = createPongReact<typeof served, "user">(
  // @ts-expect-error Somebody has to know what a tap on a message does.
  { url: "/pong" },
);
