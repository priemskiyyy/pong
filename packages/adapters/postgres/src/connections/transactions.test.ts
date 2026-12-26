import { channel, link, Pong } from "@priemskiyyy/pong";
import type { Store } from "@priemskiyyy/pong";
import { sql as statement } from "drizzle-orm";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePostgresJs } from "drizzle-orm/postgres-js";
import createSql from "postgres";
import { hasCode } from "src/hasCode";
import { postgres } from "src/postgres";
import { sleep } from "src/runs/sleep";
import { createDatabase } from "src/testing/database.fixture";
import { pretend } from "src/testing/pretend.fixture";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "vitest";
import { z } from "zod";

const database = await createDatabase();
const { pool, name } = database;
const sql = createSql({ database: name, onnotice: () => {} });

/** An app with this store, what it does to tell Bob something, and what he got. */
const createApp = <Transaction>(store: Store<Transaction>) => {
  const received: string[] = [];

  const pong = new Pong({
    store,
    channels: {
      email: channel({
        address: z.string(),
        content: ({ title }) => ({ title }),
        send: async ({ content }) => {
          received.push(content.title);

          return { status: "submitted" };
        },
      }),
    },
    people: {
      user: async (ids: string[]) =>
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { email: id },
        })),
    },
    plugins: [],
    mode: "live",
  });

  const note = pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: { text: z.string() },
    channels: { email: "now" },
    content: ({ text }) => ({
      title: text,
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  const { notify, worker } = pong.serve({ app: { note } });

  return {
    worker,
    received,
    send: (text: string, tx: Transaction) =>
      notify.app.note({ to: { id: "bob" }, text }, { tx }),
  };
};

const createSend = <Transaction>(store: Store<Transaction>) => {
  const { send } = createApp(store);

  return async (text: string, tx: Transaction) => {
    await send(text, tx);
  };
};

const listTexts = async () => {
  const { rows } = await pool.query<{ text: string }>(
    "select data ->> 'text' as text from pong.message order by place",
  );

  return rows.map(({ text }) => text);
};

/** One of them without the other is a message that never arrives, or a delivery of nothing. */
const count = async () => {
  const { rows } = await pool.query<{ messages: number; deliveries: number }>(
    `select
      (select count(*)::int from pong.message) as messages,
      (select count(*)::int from pong.delivery) as deliveries`,
  );

  return rows;
};

/** Somebody else sends the same and is not done, so whoever sends it now has to wait. */
const startWaiting = async () => {
  const client = await pool.connect();

  await client.query("begin");
  await createSend(postgres({ pool }))("slow", client);

  return {
    /** Until somebody waits for it. */
    reached: async () => {
      for (;;) {
        const { rows } = await pool.query(
          `select from pg_stat_activity
          where datname = current_database() and wait_event_type = 'Lock'`,
        );

        if (rows.length > 0) {
          return;
        }
      }
    },
    end: async () => {
      await client.query("rollback");
      client.release();
    },
  };
};

const undo = new Error("The app changed its mind");

/** The app goes on without what it took back. Any other error is one. */
const forgive = (error: unknown) => {
  if (error !== undo) {
    throw error;
  }
};

beforeAll(() => postgres({ pool }).migrate());
beforeEach(() => database.empty());

afterAll(async () => {
  await sql.end();
  await database.end();
});

type Send = (text: string) => Promise<void>;

type Case = {
  driver: string;
  /** Runs it in a transaction of the app. */
  begin: (run: (send: Send) => Promise<void>) => Promise<void>;
  /** The same, in a transaction inside of another one, which sends "outside" first. */
  nest: (run: (send: Send) => Promise<void>) => Promise<void>;
  /** Passes what is no transaction. */
  sendWithout: Send;
};

const listCases = (): Case[] => {
  const overPg = drizzlePg(pool);
  const overPostgresJs = drizzlePostgresJs(sql);
  const sendPg = createSend(postgres({ pool }));
  const sendPostgresJs = createSend(postgres({ sql }));
  const sendOverPg = createSend(postgres({ db: overPg, sql: statement }));

  const sendOverPostgresJs = createSend(
    postgres({ db: overPostgresJs, sql: statement }),
  );

  return [
    {
      driver: "pg",
      begin: (run) =>
        database.transaction((tx) => run((text) => sendPg(text, tx))),
      nest: (run) =>
        database.transaction(async (tx) => {
          await sendPg("outside", tx);
          await tx.query("savepoint inside");
          await run((text) => sendPg(text, tx)).catch(() =>
            tx.query("rollback to savepoint inside"),
          );
        }),
      sendWithout: (text) => sendPg(text, pretend(pool)),
    },
    {
      driver: "postgres.js",
      begin: async (run) => {
        await sql.begin((tx) => run((text) => sendPostgresJs(text, tx)));
      },
      nest: async (run) => {
        await sql.begin(async (tx) => {
          await sendPostgresJs("outside", tx);
          await tx
            .savepoint((inner) => run((text) => sendPostgresJs(text, inner)))
            .catch(forgive);
        });
      },
      sendWithout: (text) => sendPostgresJs(text, pretend(sql)),
    },
    {
      driver: "Drizzle over pg",
      begin: (run) =>
        overPg.transaction((tx) => run((text) => sendOverPg(text, tx))),
      nest: (run) =>
        overPg.transaction(async (tx) => {
          await sendOverPg("outside", tx);
          await tx
            .transaction((inner) => run((text) => sendOverPg(text, inner)))
            .catch(forgive);
        }),
      sendWithout: (text) => sendOverPg(text, pretend(overPg)),
    },
    {
      driver: "Drizzle over postgres.js",
      begin: (run) =>
        overPostgresJs.transaction((tx) =>
          run((text) => sendOverPostgresJs(text, tx)),
        ),
      nest: (run) =>
        overPostgresJs.transaction(async (tx) => {
          await sendOverPostgresJs("outside", tx);
          await tx
            .transaction((inner) =>
              run((text) => sendOverPostgresJs(text, inner)),
            )
            .catch(forgive);
        }),
      sendWithout: (text) => sendOverPostgresJs(text, pretend(overPostgresJs)),
    },
  ];
};

describe.each(listCases())("$driver", ({ begin, nest, sendWithout }) => {
  test("committed means written", async () => {
    await begin((send) => send("hello"));

    expect(await listTexts()).toEqual(["hello"]);
  });

  test("several at once are fine", async () => {
    const texts = ["one", "two", "three"];

    await begin(async (send) => {
      await Promise.all(texts.map(send));
    });

    expect((await listTexts()).sort()).toEqual(texts.sort());
  });

  test("rolled back means never sent", async () => {
    const failing = begin(async (send) => {
      await send("hello");

      throw undo;
    });

    await expect(failing).rejects.toBe(undo);
    expect(await listTexts()).toEqual([]);
  });

  test("a savepoint that is rolled back takes its message with it, and only that", async () => {
    await nest(async (send) => {
      await send("inside");

      throw undo;
    });

    expect(await listTexts()).toEqual(["outside"]);

    await nest((send) => send("inside"));

    expect(await listTexts()).toEqual(["outside", "inside"]);
  });

  test.each(["the transaction", "a savepoint"])(
    "the app takes back %s and does not wait for a send that is still running: nothing of it is written",
    async (which) => {
      const waiting = await startWaiting();
      const open = which === "a savepoint" ? nest : begin;
      const late: Promise<unknown>[] = [];

      const failing = open(async (send) => {
        late.push(send("slow").catch((error: unknown) => error));
        await waiting.reached();

        // The rollback stands in the queue of the connection before the next statement of the send.
        late.push(sleep(50).then(waiting.end));

        throw undo;
      });

      await failing.catch(forgive);

      const [error] = await Promise.all(late);
      const texts = await listTexts();

      expect(error).toMatchObject({ code: "INVALID_CONFIGURATION" });
      expect(texts).not.toContain("slow");
      expect(await count()).toEqual([
        { messages: texts.length, deliveries: texts.length },
      ]);
    },
  );

  test("no transaction: nothing is written, and the error says what to do", async () => {
    await expect(sendWithout("hello")).rejects.toMatchObject({
      name: "PongError",
      code: "INVALID_CONFIGURATION",
      message:
        'What you passed as tx is not in a transaction, or no longer. Begin one and wait for every send before it ends, or pass "none"',
    });
    expect(await listTexts()).toEqual([]);
  });
});

test.each([1, 2, 3, 4, 5, 6])(
  "the app rolls back while statement %i of a send is running: nothing of it is written",
  async (which) => {
    const client = await pool.connect();
    const send = createSend(postgres({ pool }));
    const rollback: Promise<unknown>[] = [];
    let statements = 0;

    const sending = send("hello", {
      query: (statement, values) => {
        const running = client.query(statement, values);

        statements += 1;

        if (statements === which) {
          rollback.push(client.query("rollback"));
        }

        return running;
      },
    });

    await client.query("begin");

    const [answer] = await Promise.allSettled([sending]);

    await Promise.all(rollback);
    client.release();

    // The last one was still inside, so the send heard of nothing.
    expect(answer.status).toBe(which === 6 ? "fulfilled" : "rejected");
    expect(statements).toBe(Math.min(which + 1, 6));
    expect(await count()).toEqual([{ messages: 0, deliveries: 0 }]);
  },
);

test.each([1, 2, 3, 4, 5, 6])(
  "the app commits while statement %i of a send is running: all of it is sent, or nothing, and then it can be sent again",
  async (which) => {
    const client = await pool.connect();
    const { send, worker, received } = createApp(postgres({ pool }));
    const commit: Promise<unknown>[] = [];
    let statements = 0;

    const sending = send("hello", {
      query: (statement, values) => {
        const running = client.query(statement, values);

        statements += 1;

        if (statements === which) {
          commit.push(client.query("commit").catch(() => null));
        }

        return running;
      },
    });

    await client.query("begin");

    const [answer] = await Promise.allSettled([sending]);

    await Promise.all(commit);
    client.release();
    await worker.run();

    const isWritten = answer.status === "fulfilled";

    expect(received).toEqual(isWritten ? ["hello"] : []);
    expect(await count()).toEqual([
      { messages: isWritten ? 1 : 0, deliveries: isWritten ? 1 : 0 },
    ]);

    await database.transaction(async (tx) => {
      const { status } = await send("hello", tx);

      expect(status).toBe(isWritten ? "duplicate" : "queued");
    });
  },
);

test("two apps that send at once in one transaction do not get in each other's way", async () => {
  const sends = [
    createSend(postgres({ pool })),
    createSend(postgres({ pool })),
  ];

  await database.transaction(async (tx) => {
    await Promise.all(sends.map((send, index) => send(`app ${index}`, tx)));
  });

  expect((await listTexts()).sort()).toEqual(["app 0", "app 1"]);
});

test("a client of pg on which nobody said begin is no transaction either", async () => {
  const client = await pool.connect();
  const send = createSend(postgres({ pool }));

  try {
    await expect(send("hello", client)).rejects.toMatchObject({
      code: "INVALID_CONFIGURATION",
    });
  } finally {
    client.release();
  }

  expect(await listTexts()).toEqual([]);
});

test.each(["repeatable read", "serializable"])(
  "a transaction of the app that is %s never writes the same twice",
  async (level) => {
    const client = await pool.connect();
    const send = createSend(postgres({ pool }));

    try {
      await client.query(`begin isolation level ${level}`);
      // From here on, it does not see what others write.
      await client.query("select from pong.message");
      await database.transaction((other) => send("hello", other));

      await expect(send("hello", client)).rejects.toSatisfy((error: unknown) =>
        hasCode(error, ["23505", "40001"]),
      );
    } finally {
      await client.query("rollback");
      client.release();
    }

    expect(await listTexts()).toEqual(["hello"]);
  },
);
