import {
  channel,
  link,
  memory,
  Pong,
  PongError,
  quietHours,
} from "@priemskiyyy/pong";
import type { PongErrorCode, StandardSchema } from "@priemskiyyy/pong";
import { createTestPong } from "@priemskiyyy/pong/testing";

// What somebody writes who has only installed the package. Without a schema library, because the core asks for none.

const text: StandardSchema<string> = {
  "~standard": {
    version: 1,
    vendor: "consumer",
    validate: (value) => {
      if (typeof value !== "string") {
        return { issues: [{ message: "This is no text" }] };
      }

      return { value };
    },
  },
};

/** What somebody passes whose types are wrong. No compiler sees it, so the package has to. */
function pretend(value: unknown): string;

function pretend(value: unknown) {
  return value;
}

const bob = {
  id: "bob",
  locale: "en",
  zone: "Europe/Berlin",
  addresses: { email: "bob@acme.example" },
};

const pong = new Pong({
  store: memory(),
  channels: {
    email: channel({
      address: text,
      content: ({ title }) => ({ subject: title }),
      send: async () => ({ status: "submitted" }),
    }),
  },
  people: { user: async (ids: string[]) => ids.map((id) => ({ ...bob, id })) },
  plugins: [quietHours({ from: "22:00", until: "08:00" })],
  mode: "live",
});

const greeted = pong.notification({
  kind: "activity",
  to: "user",
  data: { from: text },
  access: "everyone",
  channels: { email: "now" },
  content: ({ from }) => ({
    title: `Hello from ${from}`,
    text: "",
    opens: link("https://acme.example"),
  }),
});

const world = createTestPong(pong.serve({ hello: { greeted } }), {
  now: new Date("2026-03-02T11:00:00Z"),
  people: { user: [bob] },
});

await world.notify.hello.greeted({ to: bob, from: "Ann" }, { tx: "none" });
await world.advance("0m");

const subjects = world.outbox.email.map(({ content }) => content.subject);

const code = await world.notify.hello
  .greeted({ to: bob, from: pretend(42) }, { tx: "none" })
  .then(
    (): null => null,
    (error: unknown): PongErrorCode | null => {
      if (error instanceof PongError) {
        return error.code;
      }

      return null;
    },
  );

console.log(JSON.stringify({ subjects, code }));
