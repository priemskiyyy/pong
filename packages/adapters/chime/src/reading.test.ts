import { decodeEnvelope, notification } from "@priemskiyyy/chime/protocol";
import { consent, memory, pages, Pong } from "@priemskiyyy/pong";
import type { Page } from "@priemskiyyy/pong";
import { startExpo } from "@priemskiyyy/pong-expo/testing";
import * as next from "chime-next/protocol";
import { chime } from "src/chime";
import { expect, test, vi } from "vitest";
import { z } from "zod";

/** What the app on the phone gave to its own Chime, and the server to `pages()`. */
const schema = {
  room: notification({
    schema: z.object({ id: z.string(), message: z.string().optional() }),
    actions: { open: { title: "Open", execution: "foreground" } },
  }),
  letter: notification({ schema: z.object({ text: z.string() }) }),
};

const app = pages(schema, {
  room: ({ id }) => `/rooms/${id}`,
  letter: () => "/letter",
});

const bob = { id: "bob" };

const ROOM = { id: "r1", name: "Secret plans", members: ["ann@acme.example"] };

/** A real app that sends to a server like the one of Expo, with the real SDK in between. */
const start = ({
  write = chime,
  opens = () => app.room(ROOM),
  phones = ["bob"],
  text = "Look at this",
}: {
  write?: typeof chime;
  opens?: () => Page;
  phones?: string[];
  text?: string;
} = {}) => {
  const server = startExpo();

  const pong = new Pong({
    store: memory(),
    mode: "live",
    channels: { push: write({ client: server.client }) },
    people: {
      user: async (ids: string[]) =>
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: {
            push: phones.map((name) => ({
              token: `ExponentPushToken[${name}]`,
            })),
          },
          gone: async () => {},
        })),
    },
    plugins: [consent({ url: "https://acme.example/leave" })],
  });

  const content = ({ n }: { n: number }) => ({
    title: `Hello ${n}`,
    text,
    opens: opens(),
  });

  const hello = pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: { n: z.number() },
    channels: { push: "now" },
    expires: "1h",
    content,
  });

  const paper = pong.notification({
    kind: "news",
    to: "user",
    access: "everyone",
    data: { n: z.number() },
    channels: { push: "now" },
    content,
  });

  const { notify, worker } = pong.serve({ a: { hello, paper } });

  return {
    ...server,
    send: async (...numbers: number[]) => {
      for (const n of numbers) {
        await notify.a.hello({ to: bob, n }, { tx: "none" });
      }

      await worker.run();
    },
    /** Only who asked for it gets it. */
    sendNews: async () => {
      await notify.a.paper.prefer({ to: bob, channels: { push: true } });
      await notify.a.paper({ to: bob, n: 1 }, { tx: "none" });
      await worker.run();
    },
    explain: async () => {
      const [found] = await notify.a.hello.explain({ to: bob, n: 1 });

      return found?.channels.push.at(-1)?.outcome;
    },
  };
};

/** Reads a push like the app on the phone. */
const read = ({ data }: { data?: { [name: string]: unknown } | undefined }) => {
  if (typeof data?.chime !== "string") {
    throw new Error("The app finds nothing at data.chime");
  }

  const decoded = decodeEnvelope(schema, data.chime);

  if (decoded.status !== "valid") {
    throw new Error(`For the app it is ${decoded.status}`);
  }

  return decoded;
};

const getOnly = <Value>(values: Value[]) => {
  const [value] = values;

  if (value === undefined || values.length !== 1) {
    throw new Error(`There are ${values.length} of them`);
  }

  return value;
};

test("the Chime of the app reads which page it is, and only what this page needs", async () => {
  const { send, taken } = start();
  const before = Date.now();

  await send(1);

  const push = getOnly(taken);
  const { notification: opened, envelope } = read(push);

  expect(push).toMatchObject({ title: "Hello 1", body: "Look at this" });
  expect(Object.keys(push.data ?? {})).toEqual(["chime"]);
  expect(opened).toMatchObject({ type: "room", data: { id: "r1" } });
  expect(JSON.stringify(push)).not.toContain("Secret plans");
  expect(JSON.stringify(push)).not.toContain("ann@acme.example");

  expect(envelope.expires?.at).toBeGreaterThanOrEqual(before + 3_600_000);
  expect(envelope.expires?.at).toBeLessThan(before + 3_660_000);
});

test("two phones and two messages: every push has an id of its own", async () => {
  const { send, taken } = start({ phones: ["one", "two"] });

  await send(1, 2);

  const ids = taken.map((push) => read(push).envelope.event.id);

  expect(ids).toHaveLength(4);
  expect(new Set(ids).size).toBe(4);
});

test("news keep their way out, next to what Chime reads", async () => {
  const { sendNews, taken } = start();

  await sendNews();

  const push = getOnly(taken);

  expect(push.data?.unsubscribe).toMatch(/^https:\/\/acme\.example\/leave/);
  expect(read(push).status).toBe("valid");
});

test("a page that no Chime could read is refused here, and nothing leaves", async () => {
  const { send, requests, explain } = start({
    opens: () => app.letter({ text: "a".repeat(5_000) }),
  });

  await send(1);

  expect(await explain()).toEqual({ status: "failed", reason: "refused" });
  expect(requests).toEqual([]);
});

test("a long page leaves less room for the words, so that all of it fits into 4 KiB", async () => {
  const { send, taken } = start({
    opens: () => app.letter({ text: '"quoted" '.repeat(150) }),
    text: "Long words. ".repeat(500),
  });

  await send(1);

  const { title, body, data } = getOnly(taken);
  const bytes = new TextEncoder().encode(JSON.stringify({ title, body, data }));

  expect(bytes.length).toBeLessThan(3_600);
  expect(body.length).toBeGreaterThan(100);
});

test("the server has Chime 0.1, and the app 0.2: the app reads the page", async () => {
  const schemaOfNext = {
    room: next.notification({
      schema: z.object({ id: z.string() }),
      actions: { open: { title: "Open", execution: "foreground" } },
    }),
  };

  const { room } = pages(schemaOfNext, { room: ({ id }) => `/rooms/${id}` });
  const { send, taken } = start({ opens: () => room(ROOM) });

  await send(1);

  const { data } = getOnly(taken);

  expect(next.decodeEnvelope(schemaOfNext, `${data?.chime}`)).toMatchObject({
    status: "valid",
    notification: { type: "room", data: { id: "r1" } },
  });
});

test("the server has Chime 0.2, and the app 0.1: the app reads the page", async () => {
  const encodeEnvelope = vi.fn(next.encodeEnvelope);

  vi.resetModules();
  vi.doMock("@priemskiyyy/chime/protocol", () => ({ ...next, encodeEnvelope }));

  const { chime: write } = await import("src/chime");
  const { send, taken } = start({ write });

  await send(1);

  const { data } = getOnly(taken);

  expect(encodeEnvelope).toHaveBeenCalledOnce();
  expect(decodeEnvelope(schema, `${data?.chime}`)).toMatchObject({
    status: "valid",
    notification: { type: "room", data: { id: "r1" } },
  });
});
