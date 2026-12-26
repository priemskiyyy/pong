import { HeldClock } from "src/engine/time/HeldClock";
import type { Decision, Plugin } from "src/index";
import { channel, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, noon } from "src/laws/people.fixture";
import { postPeople, toPostUser } from "src/laws/small.fixture";
import { startWorld } from "src/testing/startWorld";
import { vi } from "vitest";
import { z } from "zod";

const urgent: "urgent" = "urgent";

/** Until then, everything about lunch waits. */
export const lunch = new Date("2026-12-23T14:00:00Z");

const listen = (heard: string[]) =>
  plugin({
    name: "tell",
    after: ({ type }) => {
      heard.push(type);
    },
  });

/** An app that would really call its provider. */
export const startGuestbook = (plugins: Plugin[]) => {
  const provider = vi.fn();

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: async ({ key }) => {
      provider(key);

      return { status: "submitted" };
    },
  });

  const pong = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [
      plugin({
        name: "lunch",
        before: ({ now, notification }): Decision => {
          if (notification.name !== "a.lunch" || now >= lunch) {
            return { status: "go" };
          }

          return { status: "wait", until: lunch };
        },
      }),
      ...plugins,
    ],
    mode: "live",
  });

  const shared = { ...hello, data: { title: z.string() } };

  const world = startWorld(
    pong.serve({
      a: {
        hello: pong.notification({ ...shared, channels: { post: "now" } }),
        lunch: pong.notification({ ...shared, channels: { post: "now" } }),
        // Its error comes after the one of what is urgent.
        worse: pong.notification({
          ...shared,
          channels: { post: "now" },
          content: () => {
            throw new Error("This is somebody else's");
          },
        }),
        broken: pong.notification({
          ...shared,
          kind: urgent,
          channels: { post: "now" },
          content: () => {
            throw new Error("There is no such room");
          },
        }),
      },
    }),
    {
      clock: new HeldClock(noon),
      isLive: true,
      people: { user: [toPostUser(bob.id)] },
    },
  );

  return { ...world, provider };
};

/** The same with a plugin that writes down everything it hears. */
export const createGuestbook = () => {
  const heard: string[] = [];

  return { ...startGuestbook([listen(heard)]), heard };
};
