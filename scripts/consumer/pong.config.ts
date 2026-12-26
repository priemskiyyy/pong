import { channel, link, memory, Pong } from "@priemskiyyy/pong";
import type { StandardSchema } from "@priemskiyyy/pong";
import { createPreview, development } from "@priemskiyyy/pong/development";

// The file that `pong` looks for. Node reads it as it is, so it has only types that Node can strip.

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

const bob = {
  id: "bob",
  locale: "en",
  zone: "Europe/Berlin",
  addresses: { email: "bob@acme.example" },
};

const pong = new Pong({
  store: memory(),
  mode: development(),
  channels: {
    email: channel({
      address: text,
      content: ({ title }) => ({ subject: title }),
      send: async () => ({ status: "submitted" }),
    }),
  },
  people: { user: async (ids: string[]) => ids.map((id) => ({ ...bob, id })) },
  plugins: [],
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

const served = pong.serve({ hello: { greeted } });

export const preview = createPreview(served, {
  examples: { hello: { greeted: [{ data: { from: "Ann" } }] } },
  people: { user: [bob] },
});
