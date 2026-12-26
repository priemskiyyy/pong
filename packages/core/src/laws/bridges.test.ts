import { Flare } from "@priemskiyyy/flare";
import { createMockAdapter as createFlareMock } from "@priemskiyyy/flare/mock";
import { event, Trace } from "@priemskiyyy/trace";
import { createMockAdapter as createTraceMock } from "@priemskiyyy/trace/mock";
import { HeldClock } from "src/engine/time/HeldClock";
import { analytics, channel, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { ann, bob, none, noon } from "src/laws/people.fixture";
import { postPeople, toPostUser } from "src/laws/small.fixture";
import { startWorld } from "src/testing/startWorld";
import type { Plugin } from "src/types/Plugin";
import type { PongEvent } from "src/types/PongEvent";
import { expect, test } from "vitest";
import { z } from "zod";

/** Two people, and a provider that breaks for one of them. */
const startApp = (listener: Plugin<string, never>) => {
  const pong = new Pong({
    store: memory(),
    channels: {
      post: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        send: async ({ address }) => {
          if (address === `${ann.id}`) {
            throw new Error("The connection broke");
          }

          return { status: "submitted" };
        },
      }),
    },
    people: postPeople,
    plugins: [listener],
    mode: "live",
  });

  return startWorld(
    pong.serve({
      a: { note: pong.notification({ ...hello, channels: { post: "now" } }) },
    }),
    {
      clock: new HeldClock(noon),
      people: { user: [toPostUser(bob.id), toPostUser(ann.id)] },
      isLive: true,
    },
  );
};

test("Trace: what became of a message is an event of the person who got it", async () => {
  // Like a real provider, it takes a moment to change the user.
  const mock = createTraceMock({
    onIdentity: () => new Promise((resolve) => setTimeout(resolve, 5)),
  });

  const events = {
    "Notification Ended": event<{
      notification: string;
      channel: string;
      status: string;
    }>(),
  };

  // Everybody has a Trace of their own, because one that changes its user drops what still waits.
  const track = async (happened: PongEvent) => {
    if (happened.type !== "outcome" || happened.to.who !== "user") {
      return;
    }

    const { notification, channel, outcome, to } = happened;

    const trace = new Trace({
      events,
      destinations: { research: mock.adapter },
    });

    trace.start();
    trace.user({ id: `${to.id}` });
    trace.track("Notification Ended", {
      notification: notification.name,
      channel,
      status: outcome.status,
    });

    await trace.flush();
    trace.dispose();
  };

  const { notify, advance } = startApp(analytics({ track }));

  await notify.a.note({ to: [bob, ann], n: 1 }, none);
  await advance("0m");

  const tracked = mock.sessions.flatMap(({ events }) =>
    events.map(({ name, identity, properties }) => ({
      name,
      user: identity.user?.id,
      properties,
    })),
  );

  expect(tracked).toHaveLength(2);
  expect(tracked).toEqual(
    expect.arrayContaining([
      {
        name: "Notification Ended",
        user: bob.id,
        properties: {
          notification: "a.note",
          channel: "post",
          status: "submitted",
        },
      },
      {
        name: "Notification Ended",
        user: ann.id,
        properties: {
          notification: "a.note",
          channel: "post",
          status: "indeterminate",
        },
      },
    ]),
  );
});

test("Flare: whatever threw is reported once, with the notification, the channel and the person", async () => {
  const mock = createFlareMock();
  const flare = new Flare({ destinations: { errors: mock.adapter } });

  flare.start();

  const report = plugin({
    name: "flare",
    after: (happened) => {
      if (happened.type !== "threw") {
        return;
      }

      const { notification, channel, error, to } = happened;

      flare.capture(error, {
        operation: "send a notification",
        tags: { notification: notification.name, channel },
        user: { id: `${to.id}` },
      });
    },
  });

  const { notify, advance } = startApp(report);

  await notify.a.note({ to: [bob, ann], n: 1 }, none);
  await advance("0m");
  await flare.flush();

  expect(mock.submissions).toHaveLength(1);
  expect(mock.submissions[0]?.report).toMatchObject({
    kind: "exception",
    exception: { message: "The connection broke" },
    tags: { notification: "a.note", channel: "post" },
    identity: { user: { id: ann.id } },
    operation: "send a notification",
  });
  flare.dispose();
});
