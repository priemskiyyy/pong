import { channel, link, Pong } from "@priemskiyyy/pong";
import { postgres } from "src/postgres";
import { createDatabase } from "src/testing/database.fixture";
import { waitForLock } from "src/testing/waitForLock.fixture";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { z } from "zod";

const database = await createDatabase();
const { pool } = database;
const bob = { id: "bob" };

const pong = new Pong({
  store: postgres({ pool }),
  channels: {
    email: channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      send: async () => ({ status: "submitted" }),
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

const served = pong.serve({ app: { note } });
const { notify, person } = served;

beforeAll(() => postgres({ pool }).migrate());
beforeEach(() => database.empty());
afterAll(() => database.end());

test.each([
  { word: "seen", call: () => notify.app.note.seen({ to: bob, text: "a" }) },
  {
    word: "cancel",
    call: () => notify.app.note.cancel({ to: bob, text: "a" }),
  },
  {
    word: "explain",
    call: () => notify.app.note.explain({ to: bob, text: "a" }),
  },
  { word: "seen all", call: () => person({ user: bob }).seen("all") },
  { word: "settings", call: () => person({ user: bob }).settings() },
  { word: "forget", call: () => person({ user: bob }).forget() },
  {
    word: "another send",
    call: () => notify.app.note({ to: bob, text: "b" }, { tx: "none" }),
  },
])(
  "a transaction of the app that has told Bob something does not hold up: $word",
  async ({ call }) => {
    let ended = "";

    await database.transaction(async (tx) => {
      await notify.app.note({ to: bob, text: "a" }, { tx });

      ended = await Promise.race([
        call().then(
          () => "done",
          (error: unknown) => `${error}`,
        ),
        waitForLock(pool).then(() => "waits"),
      ]);
    });

    expect(ended).toBe("done");
  },
);
