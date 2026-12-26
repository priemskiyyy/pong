import type { JSX } from "react";
import { literal } from "src/contracts/literal.fixture";
import { note } from "src/contracts/note.fixture";
import { notification } from "src/sample/pong";
import { channel, link, memory, pages, Pong } from "src/index";
import type { Answer } from "src/types/Answer";
import type { ContentOf } from "src/types/internal/ContentOf";
import type { Opened } from "src/types/Opened";
import type { Outgoing } from "src/types/Outgoing";
import { expectTypeOf } from "vitest";
import { z } from "zod";

const sms = literal({
  address: z.string(),
  send: async (): Promise<Answer> => ({ status: "submitted" }),
});

type Text = Outgoing<string, { text: string }>;

/** Sends to a provider, and is used by many channels. */
const post =
  (_: string) =>
  async ({ key }: Text): Promise<Answer<"webhook">> => ({
    status: "submitted",
    id: key,
  });

const postAll =
  (_: string) =>
  async ({ messages }: { messages: Text[] }): Promise<Answer<"webhook">[]> =>
    messages.map(({ key }) => ({ status: "submitted", id: key }));

/** Looks at no content, so every channel can use it. */
const log = async ({ key }: Outgoing<string, unknown>): Promise<Answer> => ({
  status: "submitted",
  id: key,
});

const answer = (_: Answer) => {};

const confirmed = (_: Answer<"webhook">) => {};

export const verifyAnswer = () => {
  answer({ status: "busy", because: new Error("The key is wrong") });

  // @ts-expect-error a reason is an error, so that a log can show where it comes from
  answer({ status: "busy", because: "The key is wrong" });

  // @ts-expect-error only "busy" has to say why
  answer({ status: "submitted", because: new Error("The key is wrong") });
};

/** Whoever hears later what became of a message has to know which one it was. */
export const verifyConfirmed = () => {
  const words = literal({
    address: z.string(),
    content: ({ text }: { text: string }) => ({ text }),
  });

  channel({ ...words, send: post("sms"), confirms: "webhook" });

  channel({
    ...words,
    // @ts-expect-error a webhook names the id, and nobody would know it
    send: async () => ({ status: "submitted" }),
    confirms: "webhook",
  });

  channel({
    ...words,
    send: async ({ key }) => ({ status: "submitted", id: key }),
    // @ts-expect-error each one of a batch needs its id, too
    batch: { max: 10, send: async () => [{ status: "submitted" }] },
    confirms: "webhook",
  });

  channel({
    ...words,
    // @ts-expect-error there is nothing that `check` could ask for
    send: async () => ({ status: "submitted" }),
    confirms: { after: "15m", check: async () => [] },
  });

  // @ts-expect-error it was sent, and nobody can ever say more about it
  confirmed({ status: "submitted" });

  confirmed({ status: "submitted", id: "one" });
  confirmed({ status: "busy" });
};

export const verifyChannel = () => {
  channel({ ...sms, content: ({ text }) => ({ text }) });

  channel({
    ...sms,
    content: ({ text }) => ({ text }),
    send: post("sms"),
    confirms: {
      after: "15m",
      check: async (messages) => {
        expectTypeOf(messages).toEqualTypeOf<{ id: string }[]>();

        return messages.map(({ id }) => ({
          id,
          confirmation: { status: "delivered" },
        }));
      },
    },
  });

  channel({
    ...sms,
    content: ({ text }) => ({ text }),
    send: post("sms"),
    confirms: {
      after: "15m",
      check: async (messages) =>
        messages.map(({ id }) => ({ id, confirmation: null })),
    },
  });

  channel({
    ...sms,
    content: ({ text }) => ({ text }),
    batch: {
      max: 10,
      send: async () => [
        { status: "submitted" },
        { status: "busy", because: new Error("The key is wrong") },
        new Error("The connection broke"),
      ],
    },
  });

  channel({
    ...sms,
    content: ({ text }) => ({ text }),
    batch: {
      max: 10,
      fits: ({ address, content }) => {
        expectTypeOf(address).toEqualTypeOf<string>();
        expectTypeOf(content).toEqualTypeOf<{ text: string }>();

        return content.text.length < 160;
      },
      send: async () => [],
    },
  });

  channel({
    ...sms,
    content: ({ text }) => ({ text }),
    batch: {
      max: 10,
      // @ts-expect-error a promise would always look like a yes
      fits: async () => false,
      send: async () => [],
    },
  });

  channel({
    ...sms,
    content: ({ text }) => ({ text }),
    // @ts-expect-error alone, it throws
    send: async () => new Error("The connection broke"),
  });

  channel({
    ...sms,
    content: () => ({ body: <p /> }),
    render: () => ({ html: "" }),
  });

  // @ts-expect-error a React element cannot wait in a database: render it first
  channel({ ...sms, content: () => ({ body: <p /> }) });

  channel({
    ...sms,
    content: () => ({ body: <p /> }),
    // @ts-expect-error rendered, but still React
    render: (content) => content,
  });

  const pager = channel({
    ...sms,
    content: ({ title }): { title: string; level: "low" | "high" } => ({
      title,
      level: "low",
    }),
    send: async ({ content }) => {
      expectTypeOf(content.level).toEqualTypeOf<"low" | "high">();

      return { status: "submitted" };
    },
  });

  expectTypeOf<ContentOf<typeof pager>>().toEqualTypeOf<{
    title: string;
    level: "low" | "high";
  }>();

  const letter = channel({
    ...sms,
    content: () => ({ body: <p /> }),
    render: async ({ body }) => ({ html: `${body.key}` }),
    send: async ({ content }) => {
      expectTypeOf(content).toEqualTypeOf<{ html: string }>();

      return { status: "submitted" };
    },
  });

  expectTypeOf<ContentOf<typeof letter>>().toEqualTypeOf<{
    body: JSX.Element;
  }>();

  channel({
    ...sms,
    content: ({ text }) => ({ text }),
    // @ts-expect-error what if it did not work? only true answers
    send: async () => true,
  });

  channel({
    ...sms,
    content: ({ text }) => ({ text }),
    // @ts-expect-error only two answers
    secrets: "public",
  });

  channel({ ...sms, content: ({ text }) => ({ text }), send: post("/text") });

  channel({
    ...sms,
    content: ({ text }) => ({ text }),
    send: post("/text"),
    batch: { max: 10, send: postAll("/text") },
  });

  channel({ ...sms, content: ({ title }) => ({ title }), send: log });

  channel({
    ...sms,
    content: ({ title }) => ({ title }),
    // @ts-expect-error it needs a text, and this channel has only a title
    send: post("/text"),
  });

  channel({
    ...sms,
    content: ({ title }) => ({ title }),
    // @ts-expect-error so do many at once
    batch: { max: 10, send: postAll("/text") },
  });

  // @ts-expect-error what kind of address?
  channel({ content: ({ text }) => ({ text }), send: sms.send });

  channel({
    ...sms,
    content: ({ text }) => ({ text }),
    // @ts-expect-error sends something else than its content
    send: async ({ content }) => ({ status: "submitted", id: content.body }),
  });

  notification({
    ...note,
    channels: {
      // @ts-expect-error an email with a number where React belongs
      email: { content: () => ({ subject: "", body: 5 }) },
    },
  });

  // @ts-expect-error not a real address of a page
  link("/admin");

  pages(
    { a: { schema: z.object({}) }, b: { schema: z.object({}) } },
    // @ts-expect-error a page without a link for emails
    { a: () => "/" },
  );
};

/** A link is made of what somebody gives to a page, and the schema reads it only on the phone. */
export const verifyPageLinks = () => {
  const day = z.object({ on: z.string().transform((on) => new Date(on)) });

  pages({ day: { schema: day } }, { day: ({ on }) => `/days/${on.slice(1)}` });

  pages(
    { day: { schema: day } },
    // @ts-expect-error nobody has made a date of it yet
    { day: ({ on }) => `/days/${on.getTime()}` },
  );
};

/** A push that the app opens by itself, on the right page. */
export const verifyOpening = () => {
  const push = channel({
    address: z.string(),
    opens: "page",
    content: ({ title }) => ({ title }),
    send: async ({ page }) => {
      expectTypeOf(page).toEqualTypeOf<Opened>();

      // @ts-expect-error a page has a name and data, and its link stays on the server
      return { status: "submitted", id: page.link };
    },
  });

  const letter = channel({
    address: z.string(),
    content: ({ link }) => ({ link }),
    send: async ({ page }) => {
      expectTypeOf(page).toEqualTypeOf<null>();

      return { status: "submitted" };
    },
  });

  const people = {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "UTC",
        addresses: { push: id, letter: id },
      })),
  };

  const own = new Pong({
    store: memory(),
    mode: "live",
    plugins: [],
    channels: { push, letter },
    people,
  });

  const base = literal({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: {},
  });

  own.notification({
    ...base,
    channels: { letter: "now" },
    content: () => ({
      title: "",
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  own.notification({
    ...base,
    channels: { letter: "now", push: "now" },
    content: () => ({
      title: "",
      text: "",
      // @ts-expect-error the push cannot open what is outside of the app
      opens: link("https://acme.example"),
    }),
  });

  // @ts-expect-error a channel opens a page or a link, and nothing else
  channel({ ...sms, opens: "app", content: ({ text }) => ({ text }) });
};
