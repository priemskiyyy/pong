import { link, memory, plugin, Pong } from "@priemskiyyy/pong";
import { createElement } from "react";
import { render, toPlainText } from "react-email";
import { resend } from "src/resend";
import { Basic } from "src/testing/Basic.fixture";
import type { ResendClient } from "src/types/internal/ResendClient";

const getFiles = (id: string) => {
  if (!id.startsWith("file")) {
    return [];
  }

  return [{ name: "a.txt", content: new TextEncoder().encode("hello") }];
};

/** An app that is not a test world: a store, a worker, and the real SDK. */
export const startApp = (
  client: () => ResendClient,
  {
    from = "Acme <hi@acme.com>",
    getAddress = (id: string) => `${id}@example.com`,
  } = {},
) => {
  const errors: string[] = [];
  let isVisible = true;

  const pong = new Pong({
    store: memory(),
    channels: {
      email: resend({
        client,
        from,
        react: { render, toPlainText },
        template: Basic,
      }),
    },
    people: {
      user: async (ids: string[]) =>
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { email: getAddress(id) },
        })),
    },
    plugins: [
      plugin({
        name: "listening",
        after: (event) => {
          if (event.type === "threw") {
            errors.push(`${event.error}`);
          }
        },
      }),
    ],
    mode: "live",
  });

  const written = pong.notification({
    kind: "activity",
    to: "user",
    data: {},
    access: () => isVisible,
    channels: { email: "now" },
    content: () => ({
      title: "Ann",
      text: "wrote to you",
      opens: link("https://acme.example"),
    }),
    expires: "1h",
  });

  const receipt = pong.notification({
    kind: "activity",
    to: "user",
    data: {},
    access: "everyone",
    channels: {
      email: {
        content: ({ to }) => ({
          subject: "Your receipt",
          body: createElement("p", null, "You paid"),
          attachments: getFiles(to.id),
        }),
      },
    },
    content: () => ({
      title: "Thank you",
      text: "You paid",
      opens: link("https://acme.example"),
    }),
    expires: "1h",
  });

  const { notify, worker } = pong.serve({ chat: { written, receipt } });

  return {
    errors,
    worker,
    hide: () => {
      isVisible = false;
    },
    send: (...ids: string[]) =>
      notify.chat.written({ to: ids.map((id) => ({ id })) }, { tx: "none" }),
    /** Whoever has an id that begins with "file" gets a file, too. */
    sendReceipt: (...ids: string[]) =>
      notify.chat.receipt({ to: ids.map((id) => ({ id })) }, { tx: "none" }),
    cancel: (id: string) => notify.chat.written.cancel({ to: { id } }),
    explain: async (id: string, which: "written" | "receipt" = "written") => {
      const [found] = await notify.chat[which].explain({ to: { id } });

      return found?.channels.email.at(-1)?.outcome;
    },
  };
};
