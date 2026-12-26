import { channel, link, memory, Pong, preferences } from "@priemskiyyy/pong";
import { createPongReact, listSettings } from "@priemskiyyy/pong-react";
import type { SettingsWords } from "@priemskiyyy/pong-react";
import { renderToStaticMarkup } from "react-dom/server";
import { z } from "zod";

// The same for somebody who shows an inbox and the settings, here as a server renders them first.

const pong = new Pong({
  store: memory(),
  channels: {
    inbox: channel({
      address: { "~standard": { version: 1, vendor: "me", validate: isText } },
      content: ({ title, text, link }) => ({ title, text, link }),
      send: async () => ({ status: "submitted" }),
      inbox: true,
      silent: true,
    }),
  },
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "Europe/Berlin",
        addresses: { inbox: id },
      })),
  },
  plugins: [preferences()],
  mode: "live",
});

function isText(value: unknown) {
  return typeof value === "string"
    ? { value }
    : { issues: [{ message: "This is no text" }] };
}

const written = pong.notification({
  kind: "activity",
  to: "user",
  data: {},
  access: "everyone",
  channels: { inbox: "now" },
  content: () => ({
    title: "Ann",
    text: "Hello",
    opens: link("https://acme.example"),
  }),
});

const served = pong.serve({ chat: { written } });

const { useInbox, useSettings } = createPongReact<typeof served, "user">({
  url: "https://acme.example/pong",
  open: () => {},
});

const WORDS = {
  all: { inbox: "In the app" },
  each: { chat: { written: "New messages" } },
} satisfies SettingsWords<typeof served, "user">;

const Screen = () => {
  const inbox = useInbox();
  const settings = useSettings();

  if (inbox.status !== "ready" || settings.status !== "ready") {
    return (
      <p>
        {inbox.status}, {settings.status}
      </p>
    );
  }

  return (
    <ul>
      {listSettings(settings, WORDS).each.map(({ name, title }) => (
        <li key={name}>
          {title}, {inbox.unseen.count}
        </li>
      ))}
    </ul>
  );
};

const answer = await served.respond(
  new Request("https://acme.example/pong?show=settings"),
  { as: { user: { id: "bob" } } },
);

const { all, each } = z
  .object({ all: z.record(z.string(), z.boolean()), each: z.unknown() })
  .parse(await answer.json());

console.log(
  JSON.stringify({
    first: renderToStaticMarkup(<Screen />),
    settings: { all, each },
  }),
);
