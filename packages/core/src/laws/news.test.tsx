import { hello } from "src/laws/hello.fixture";
import { ann, bob, eve, none, noon, toUser } from "src/laws/people.fixture";
import { pong } from "src/sample/pong";
import { createTestPong } from "src/testing/createTestPong";
import type { Confirmation } from "src/types/Confirmation";
import { expect, test } from "vitest";

test("newsletter: a link to leave, and a spam complaint means the same", async () => {
  const issue = pong.notification({
    ...hello,
    kind: "news",
    channels: {
      email: {
        content: ({ n, unsubscribe }) => ({
          subject: `${n}`,
          body: <a href={unsubscribe}>Leave</a>,
          replyTo: unsubscribe,
        }),
      },
    },
  });

  const users = [bob, ann];

  const { notify, advance, outbox, unsubscribe, confirm } = createTestPong(
    pong.serve({ news: { issue } }),
    { now: noon, people: { user: users } },
  );

  const audience = async (after: { id: string } | null) => {
    if (after === null) {
      return users;
    }

    return [];
  };

  for (const to of users) {
    await notify.news.issue.prefer({ to, channels: { email: true } });
  }

  await notify.news.issue.broadcast({ n: 1 }, { audience, max: 10 });
  await advance("1m");

  const [first, second] = outbox.email;
  const token = new URL(`${first?.content.replyTo}`).searchParams.get("token");

  expect(await unsubscribe(`${token}`)).toEqual({ status: "done" });
  expect(await unsubscribe("guess")).toEqual({ status: "unknown-token" });

  await confirm.email({ id: `${second?.id}` }, { status: "complained" });
  await notify.news.issue.broadcast({ n: 2 }, { audience, max: 10 });
  await advance("1m");

  expect(outbox.email).toHaveLength(2);

  const tooMany = notify.news.issue.broadcast({ n: 3 }, { audience, max: 1 });

  await expect(tooMany).rejects.toMatchObject({ code: "AUDIENCE_TOO_LARGE" });
  await expect(tooMany).rejects.toThrow("more than 1");
});

test.each<{ name: string; words: Confirmation["status"][] }>([
  { name: "a complaint", words: ["complained"] },
  {
    name: "a complaint about an email that never arrived",
    words: ["refused", "complained"],
  },
  { name: "that they wanted no more of it before", words: ["unwanted"] },
  {
    name: "a complaint about a dead address",
    words: ["address-gone", "complained"],
  },
])(
  "$name comes once more, months later, and does not undo the yes of the person",
  async ({ words }) => {
    const issue = pong.notification({
      ...hello,
      kind: "news",
      channels: { email: "now" },
    });

    const { notify, advance, outbox, confirm } = createTestPong(
      pong.serve({ news: { issue } }),
      { now: noon, people: { user: [bob] } },
    );

    const want = () =>
      notify.news.issue.prefer({ to: bob, channels: { email: true } });

    const send = async (n: number) => {
      await notify.news.issue({ to: bob, n }, none);
      await advance("1m");

      return outbox.email.length;
    };

    await want();
    await send(1);

    const complain = async (index: number) => {
      const id = `${outbox.email[index]?.id}`;

      for (const status of words) {
        await confirm.email({ id }, { status });
      }
    };

    await complain(0);
    expect(await send(2)).toBe(1);

    await want();
    await complain(0);
    expect(await send(3)).toBe(2);

    // But one about the next message is a new one.
    await complain(1);
    expect(await send(4)).toBe(2);
  },
);

test("the wrong newsletter is leaving: stop it for everybody", async () => {
  const issue = pong.notification({
    ...hello,
    kind: "news",
    channels: { email: "now" },
  });

  const crowd = Array.from({ length: 50 }, (_, index) => toUser(`u${index}`));

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { issue } }),
    { now: noon, people: { user: crowd } },
  );

  for (const to of crowd) {
    await notify.a.issue.prefer({ to, channels: { email: true } });
  }

  const answer = await notify.a.issue.broadcast(
    { n: 1 },
    {
      audience: async (after) => {
        if (after === null) {
          return crowd;
        }

        return [];
      },
      max: 100,
      at: { next: "18:00" },
    },
  );

  await advance("1h");
  await notify.a.issue.cancel({ n: 1 });
  await advance("1d");

  expect(answer).toEqual({ status: "queued", people: { count: 50 } });
  expect(outbox.email).toEqual([]);
});

test.each([
  { isAsked: false, name: "a cancel stops only what is written, so nobody" },
  { isAsked: true, name: "relevant stops it for everybody" },
])(
  "the wrong newsletter is stopped while its broadcast still goes from page to page: $name",
  async ({ isAsked }) => {
    let isStopped = false;

    const issue = pong.notification({
      ...hello,
      kind: "news",
      channels: { email: "now" },
      relevant: () => !isAsked || !isStopped,
    });

    const { notify, advance, outbox } = createTestPong(
      pong.serve({ a: { issue } }),
      { now: noon, people: { user: [ann, bob, eve] } },
    );

    for (const to of [ann, bob, eve]) {
      await notify.a.issue.prefer({ to, channels: { email: true } });
    }

    await notify.a.issue.broadcast(
      { n: 1 },
      {
        audience: async (after) => {
          if (after === null) {
            return [ann, bob];
          }

          if (after.id === eve.id) {
            return [];
          }

          isStopped = true;
          await notify.a.issue.cancel({ n: 1 });

          return [eve];
        },
        max: 100,
      },
    );
    await advance("1d");

    expect(outbox.email).toHaveLength(isAsked ? 0 : 3);
  },
);

test("reply to Ann, not to us", async () => {
  const message = pong.notification({
    ...hello,
    channels: {
      email: {
        content: () => ({
          subject: "Hi",
          replyTo: "ann@example.com",
          body: <p>Hello</p>,
        }),
      },
    },
  });

  const { notify, advance, outbox } = createTestPong(
    pong.serve({ a: { message } }),
    { now: noon, people: { user: [bob] } },
  );

  await notify.a.message({ to: bob, n: 1 }, none);
  await advance("1m");

  expect(outbox.email.map(({ content }) => content.replyTo)).toEqual([
    "ann@example.com",
  ]);
});
