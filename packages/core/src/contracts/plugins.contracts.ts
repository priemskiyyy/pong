import { base } from "src/contracts/base.fixture";
import { given } from "src/contracts/given.fixture";
import { note } from "src/contracts/note.fixture";
import { plain } from "src/contracts/plain.fixture";
import { analytics, consent, plugin, Pong, quietHours } from "src/index";
import type { UserId } from "src/sample/ids/UserId";
import { people as everybody } from "src/sample/people";
import type { Hours } from "src/types/Hours";
import type { Moment } from "src/types/Moment";
import type { Plugin } from "src/types/Plugin";
import type { PongEvent } from "src/types/PongEvent";
import type { Recipient } from "src/types/Recipient";
import { expectTypeOf } from "vitest";

declare const audit: Plugin<"audit">;
declare const several: Plugin[];
declare const hours: Map<UserId, Hours>;

export const verifyPlugins = () => {
  plain.notification({
    ...note,
    // @ts-expect-error news without consent()
    kind: "news",
    channels: { email: "now" },
  });

  new Pong({
    ...base,
    plugins: [consent({ url: "https://acme.example" })],
  }).notification({ ...note, kind: "news", channels: { email: "now" } });

  new Pong({ ...base, plugins: [audit] }).notification({
    ...note,
    // @ts-expect-error news, but the type of this plugin does not say that it asks for consent
    kind: "news",
    channels: { email: "now" },
  });

  new Pong({ ...base, plugins: several }).notification({
    ...note,
    // @ts-expect-error news, but nobody knows what is in the list
    kind: "news",
    channels: { email: "now" },
  });

  const { notify } = plain.serve({
    chat: { one: plain.notification({ ...note, channels: { push: "now" } }) },
  });

  // @ts-expect-error people switch channels off, but preferences() is not there
  notify.chat.one.prefer({ to: given.bob, channels: { push: false } });

  // @ts-expect-error quiet from when until when?
  quietHours({ from: "22:00" });
  // @ts-expect-error quiet from when?
  quietHours(() => ({ until: "08:00" }));
  // @ts-expect-error a page to leave, but not https
  consent({ url: "http://acme.example" });
  // @ts-expect-error a plugin that forces a message out
  plugin({ name: "force", before: () => ({ status: "send" }) });
  // @ts-expect-error a plugin sees no content and no data
  plugin({ name: "read", before: ({ content }) => content });
  // @ts-expect-error wait, but until when?
  plugin({ name: "wait", before: () => ({ status: "wait" }) });

  plugin({
    name: "watch",
    after: (event) => {
      expectTypeOf(event).toEqualTypeOf<PongEvent>();
      expectTypeOf(event.type).toEqualTypeOf<
        | "queued"
        | "moved"
        | "duplicate"
        | "limited"
        | "seen"
        | "outcome"
        | "threw"
      >();
    },
  });

  const all = { ...base, people: everybody };

  const ownHours = quietHours(async ({ id }: Recipient<typeof base.people>) => {
    expectTypeOf(id).toEqualTypeOf<UserId>();

    return hours.get(id) ?? "never";
  });

  new Pong({ ...base, plugins: [ownHours] });

  // @ts-expect-error made for users, and here a team and a guest get messages, too
  new Pong({ ...all, plugins: [ownHours] });

  const watch = plugin({
    name: "watch",
    before: ({ to }: Moment<typeof base.people>) => {
      expectTypeOf(to.id).toEqualTypeOf<UserId>();

      return { status: "go" };
    },
    after: ({ to }: PongEvent<typeof base.people>) => {
      expectTypeOf(to.id).toEqualTypeOf<UserId>();
    },
  });

  new Pong({ ...base, plugins: [watch] });

  // @ts-expect-error it reads the ids of users, and one of a team is something else
  new Pong({ ...all, plugins: [watch] });

  const track = ({ to }: PongEvent<typeof base.people>) => to.id;

  new Pong({ ...base, plugins: [analytics({ track })] });

  // @ts-expect-error it counts users, and would count a team as one
  new Pong({ ...all, plugins: [analytics({ track })] });

  new Pong({
    ...all,
    plugins: [
      quietHours((to: Recipient<typeof everybody>) => {
        // @ts-expect-error of a user, a team or a guest: first ask `who`
        expectTypeOf(to.id).toEqualTypeOf<UserId>();

        if (to.who === "user") {
          expectTypeOf(to.id).toEqualTypeOf<UserId>();
        }

        return "never";
      }),
      analytics({
        track: ({ to }: PongEvent<typeof everybody>) => {
          expectTypeOf(to.who).toEqualTypeOf<"user" | "team" | "guest">();
        },
      }),
    ],
  });

  new Pong({
    ...all,
    plugins: [
      quietHours(({ who, id }) => {
        expectTypeOf(who).toEqualTypeOf<string>();
        expectTypeOf(id).toEqualTypeOf<unknown>();

        return "never";
      }),
    ],
  });

  // @ts-expect-error do real people get it? nobody said
  new Pong({
    store: base.store,
    channels: base.channels,
    people: base.people,
    plugins: [],
  });

  new Pong({
    ...base,
    plugins: [],
    // @ts-expect-error only for whom?
    mode: { only: ["me@example.com"] },
  });
};
