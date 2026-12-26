import { HeldClock } from "src/engine/time/HeldClock";
import { hello } from "src/laws/hello.fixture";
import { ann, bob, noon } from "src/laws/people.fixture";
import { standStill } from "src/laws/standStill.fixture";
import { Nap } from "src/races/app/Nap";
import { ServerDatabase } from "src/races/app/ServerDatabase";
import { app, pong } from "src/sample/pong";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import type { MemoryTransaction } from "src/store/MemoryTransaction";
import { runInDatabase } from "src/testing/runInDatabase";
import { startWorld } from "src/testing/startWorld";
import { z } from "zod";

/** A web server and a worker on one database. Both can fall asleep in the middle of their work. Message 3 has a check that a test can change, so that the two messages of a group part. */
export const startInterrupted = (ids?: { create: () => string }) => {
  const clock = new HeldClock(new Date(noon));
  const database = new MemoryDatabase();
  const naps = { web: new Nap(), worker: new Nap() };
  let check = () => true;
  let isDead = false;

  const chat = pong.notification({
    ...hello,
    data: { ...hello.data, room: z.string().optional() },
    relevant: ({ n }) => n !== 3 || check(),
    group: { by: () => "all", within: "5m" },
    expires: "1d",
    channels: {
      email: "now",
      sms: {
        when: { unless: "email" },
        content: ({ all }) => ({ text: all.map(({ n }) => n).join("+") }),
      },
    },
    content: ({ all }) => ({
      title: all.map(({ n }) => n).join("+"),
      text: "",
      opens: app.signIn({}),
    }),
  });

  const served = pong.serve({ inbox: { chat } });

  const shared = {
    clock,
    people: { user: [bob, ann] },
    ...(ids !== undefined && { ids }),
  };

  const web = startWorld(served, {
    ...shared,
    database: new ServerDatabase(database, naps.web.pass),
  });

  const worker = startWorld(served, {
    ...shared,
    database: new ServerDatabase(database, async () => {
      await naps.worker.pass();

      if (isDead) {
        throw new Error("This server is dead");
      }
    }),
  });

  const servers = [web, worker];

  return {
    web,
    clock,
    naps,
    chat: web.notify.inbox.chat,
    /** The same, asked on the other server. */
    otherChat: worker.notify.inbox.chat,
    emails: () => servers.flatMap(({ outbox }) => outbox.email),
    texts: () => servers.flatMap(({ outbox }) => outbox.sms),
    setCheck: (next: () => boolean) => {
      check = next;
    },
    /** One of the app itself, on the web server. */
    transaction: (run: (tx: MemoryTransaction) => Promise<void>) =>
      runInDatabase(database, run),
    /** What the worker does next, it does not do any more. */
    die: async () => {
      isDead = true;
    },
    /** The worker does everything that is due. */
    work: async () => {
      try {
        await worker.advance("0m");
      } catch (error) {
        if (!isDead) {
          throw error;
        }
      }
    },
    /** This server falls asleep before this statement, the other thing begins, and the server wakes up again. `false`: it was done before that. */
    interrupt: async (
      server: "web" | "worker",
      statement: number,
      {
        run,
        other,
      }: { run: () => Promise<unknown>; other: () => Promise<unknown> },
    ) => {
      const nap = naps[server];

      nap.plan(statement);

      const running = run();

      await standStill();

      const hasSlept = nap.isAsleep;
      const happening = other();

      await standStill();
      nap.end();
      await Promise.all([running, happening]);

      return hasSlept;
    },
  };
};
