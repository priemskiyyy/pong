import { channel, link, Pong } from "@priemskiyyy/pong";
import { postgres } from "src/postgres";
import { countHalves } from "src/runs/countHalves";
import { createDatabase } from "src/testing/database.fixture";
import type { PgClient } from "src/types/PgClient";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { z } from "zod";

const database = await createDatabase();
const { pool } = database;
const bob = { id: "bob" };
const received: string[] = [];

const pong = new Pong({
  store: postgres({ pool }),
  channels: {
    push: channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      send: async ({ content }) => {
        received.push(content.title);

        return { status: "submitted" };
      },
    }),
    inbox: channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      send: async () => ({ status: "submitted" }),
      silent: true,
      inbox: true,
    }),
  },
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "UTC",
        addresses: { push: id, inbox: id },
      })),
  },
  plugins: [],
  mode: "live",
});

const chat = pong.notification({
  kind: "activity",
  to: "user",
  access: "everyone",
  data: { text: z.string() },
  group: { by: () => "all", within: "5m" },
  channels: { push: "now", inbox: "now" },
  content: ({ all }) => ({
    title: all.map(({ text }) => text).join(" "),
    text: "",
    opens: link("https://acme.example"),
  }),
});

const { notify, worker, person } = pong.serve({ app: { chat } });

beforeAll(() => postgres({ pool }).migrate());
beforeEach(async () => {
  received.length = 0;
  await database.empty();
});
afterAll(() => database.end());

/** An app that forgets to wait: it commits right after this statement of the call has started. */
const commitEarly = async (
  call: (tx: PgClient) => Promise<unknown>,
  which: number,
) => {
  const client = await pool.connect();
  const commit: Promise<PromiseSettledResult<unknown>[]>[] = [];
  let statements = 0;

  const calling = call({
    query: (statement, values) => {
      const running = client.query(statement, values);

      statements += 1;

      if (statements === which) {
        commit.push(Promise.allSettled([client.query("commit")]));
      }

      return running;
    },
  });

  await client.query("begin");

  const [answer] = await Promise.allSettled([calling]);
  const [ended] = (await Promise.all(commit)).flat();

  client.release();

  return {
    isWritten: answer.status === "fulfilled",
    /** What the app hears when it commits. */
    refused: ended?.status === "rejected" ? `${ended.reason}` : null,
  };
};

test.each(Array.from({ length: 11 }, (_, index) => index + 1))(
  "a send that is cut off at statement %i leaves the group as it was, or is a part of it",
  async (which) => {
    const heard = vi.spyOn(console, "error").mockImplementation(() => {});

    await notify.app.chat({ to: bob, text: "one" }, { tx: "none" });

    const { isWritten } = await commitEarly(
      (tx) => notify.app.chat({ to: bob, text: "two" }, { tx }),
      which,
    );

    const expected = isWritten ? "one two" : "one";
    const before = await person({ user: bob }).inbox();

    const { next } = await worker.run();

    const after = await person({ user: bob }).inbox();

    expect({
      next,
      received,
      heard: heard.mock.calls,
      before,
      after,
    }).toMatchObject({
      next: null,
      received: [expected],
      heard: [],
      before: { items: [], unseen: { count: 0 } },
      after: { items: [{ title: expected }], unseen: { count: 1 } },
    });
    expect(
      await notify.app.chat.explain({ to: bob, text: "two" }),
    ).toHaveLength(isWritten ? 1 : 0);
  },
);

const FIRST = new Date("2030-01-01T09:00:00Z");
const SECOND = new Date("2030-01-02T09:00:00Z");
const one = { to: bob, text: "one" };

const moments = Array.from({ length: 16 }, (_, index) => index + 1);

test("a new time that is cut off anywhere loses nothing of what waited: the app hears of it when it commits", async () => {
  const before = { status: "pending", until: FIRST };
  const after = { status: "pending", until: SECOND };
  const refusals = new Set<string | null>();

  for (const which of moments) {
    await database.empty();
    await notify.app.chat(one, { tx: "none", at: FIRST });

    const { isWritten, refused } = await commitEarly(
      (tx) => notify.app.chat(one, { tx, at: SECOND }),
      which,
    );

    const [found] = await notify.app.chat.explain(one);

    const outcomes = [
      found?.channels.push.at(-1)?.outcome,
      found?.channels.inbox.at(-1)?.outcome,
    ];

    refusals.add(refused);

    expect({ which, halves: await countHalves(pool) }).toEqual({
      which,
      halves: {},
    });

    if (isWritten) {
      expect({ which, outcomes }).toEqual({ which, outcomes: [after, after] });
    }

    if (refused !== null) {
      expect({ which, outcomes }).toEqual({
        which,
        outcomes: [before, before],
      });
    }
  }

  expect([...refusals].join()).toContain("Await every call");
});
