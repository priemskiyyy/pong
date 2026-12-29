import { channel, consent, link, memory, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { ann, bob, none, noon } from "src/laws/people.fixture";
import { createPost, postPeople, toPostUser } from "src/laws/small.fixture";
import { waitFor } from "src/laws/waitFor.fixture";
import { UserId } from "src/sample/ids/UserId";
import { createTestPong } from "src/testing/createTestPong";
import { afterEach, expect, test, vi } from "vitest";
import { z } from "zod";

afterEach(() => {
  vi.useRealTimers();
});

test("Vercel: no process that stays, only a call from time to time", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });

  const { post, received } = createPost();

  const small = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: "live",
  });

  const posted = small.notification({ ...hello, channels: { post: "now" } });
  const { notify, worker } = small.serve({ a: { posted } });
  const soon = new Date(Date.now() + 300);

  await notify.a.posted({ to: bob, n: 1 }, none);
  await notify.a.posted({ to: ann, n: 1 }, { tx: "none", at: soon });

  expect(await worker.run()).toEqual({ next: soon });
  expect(received.map(({ address }) => address)).toEqual(["bob"]);

  vi.setSystemTime(soon);

  expect(await worker.run()).toEqual({ next: null });
  expect(received.map(({ address }) => address)).toEqual(["bob", "ann"]);
});

test("staging: real channels, but only for Ann", async () => {
  const { post, received } = createPost();

  const staging = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [],
    mode: { only: [{ user: ann }] },
  });

  const posted = staging.notification({ ...hello, channels: { post: "now" } });
  const { notify, worker } = staging.serve({ a: { posted } });

  await notify.a.posted({ to: [bob, ann], n: 1 }, none);

  const running = await worker.start();

  if (running.status === "failed") {
    throw running.error;
  }

  await waitFor(() => {
    expect(received).toHaveLength(1);
  });
  await running.stop();

  expect(received.map(({ address }) => address)).toEqual(["ann"]);

  const [found] = await notify.a.posted.explain({ to: bob, n: 1 });

  expect(found?.channels.post.at(-1)?.outcome).toEqual({
    status: "skipped",
    reason: "not-live",
  });
});

test(
  "5,000 newsletters are leaving at 10 a second: a code still goes first",
  { timeout: 180_000 },
  async () => {
    const post = channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      send: async () => ({ status: "submitted" }),
      rate: { total: "10/s" },
    });

    const slow = new Pong({
      store: memory(),
      channels: { post },
      people: postPeople,
      plugins: [consent({ url: "https://acme.com/leave" })],
      mode: "live",
    });

    const issue = slow.notification({
      ...hello,
      kind: "news",
      channels: { post: "now" },
      content: () => ({
        title: "news",
        text: "",
        opens: link("https://acme.com"),
      }),
    });

    const code = slow.notification({
      ...hello,
      kind: "urgent",
      channels: { post: "now" },
      content: () => ({
        title: "code",
        text: "",
        opens: link("https://acme.com"),
      }),
    });

    const crowd = Array.from({ length: 5000 }, (_, index) =>
      toPostUser(UserId.parse(`u${index}`)),
    );

    const { notify, advance, outbox } = createTestPong(
      slow.serve({ a: { issue, code } }),
      { now: noon, people: { user: [...crowd, toPostUser(bob.id)] } },
    );

    for (const to of crowd) {
      await notify.a.issue.prefer({ to, channels: { post: true } });
    }

    await notify.a.issue.broadcast(
      { n: 1 },
      {
        audience: async (after) => {
          if (after === null) {
            return crowd;
          }

          return [];
        },
        max: 5000,
      },
    );
    await advance("10s");
    await notify.a.code({ to: bob, n: 1 }, none);
    await advance("1s");

    const sent = outbox.post.find(({ content }) => content.title === "code");

    expect(sent?.at.getTime()).toBeLessThanOrEqual(noon.getTime() + 10_200);
    expect(outbox.post.length).toBeGreaterThan(90);
    expect(outbox.post.length).toBeLessThan(120);
  },
);

test("what a provider needs: tags, a thread, a header to leave, and what is urgent", async () => {
  const received: unknown[] = [];

  const post = channel({
    address: z.string(),
    content: ({ title, to }) => ({ title: `${title} ${to.locale}` }),
    send: async ({ content, notification, group, unsubscribe }) => {
      received.push({
        content,
        notification,
        group: group !== null,
        unsubscribe: unsubscribe !== null,
      });

      return { status: "submitted" };
    },
  });

  const small = new Pong({
    store: memory(),
    channels: { post },
    people: {
      user: async (ids: UserId[]) =>
        ids.map((id) => ({ ...toPostUser(id), locale: "uk" })),
    },
    plugins: [consent({ url: "https://acme.com/leave" })],
    mode: "live",
  });

  const chat = small.notification({
    ...hello,
    channels: { post: "now" },
    group: { by: ({ n }) => n, within: "1m" },
    content: () => ({
      title: "chat",
      text: "",
      opens: link("https://acme.com"),
    }),
  });

  const news = small.notification({
    ...hello,
    kind: "news",
    channels: { post: "now" },
    content: () => ({
      title: "news",
      text: "",
      opens: link("https://acme.com"),
    }),
  });

  const { notify, worker } = small.serve({ a: { chat, news } });

  await notify.a.news.prefer({ to: bob, channels: { post: true } });
  await notify.a.chat({ to: bob, n: 1 }, none);
  await worker.run();
  await notify.a.news({ to: bob, n: 1 }, none);
  await worker.run();

  expect(received).toEqual([
    {
      content: { title: "chat uk" },
      notification: { name: "a.chat", kind: "activity" },
      group: true,
      unsubscribe: false,
    },
    {
      content: { title: "news uk" },
      notification: { name: "a.news", kind: "news" },
      group: false,
      unsubscribe: true,
    },
  ]);
});
