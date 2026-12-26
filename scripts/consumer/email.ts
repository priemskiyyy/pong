import { memory, Pong } from "@priemskiyyy/pong";
import { resend, resendWebhook } from "@priemskiyyy/pong-resend";
import { createElement } from "react";
import { Resend } from "resend";

// The same for somebody who sends emails: with the real SDK and the types of React next to it.

const client = () => new Resend("re_consumer");

const pong = new Pong({
  store: memory(),
  channels: {
    email: resend({
      client,
      from: "Acme <hi@acme.example>",
      react: { render: async () => "<p></p>", toPlainText: () => "" },
      template: ({ title }) => createElement("p", null, title),
    }),
  },
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "Europe/Berlin",
        addresses: { email: `${id}@acme.example` },
      })),
  },
  plugins: [],
  mode: "live",
});

const handle = resendWebhook({
  client,
  secret: "whsec_Y29uc3VtZXI=",
  confirm: pong.confirm.email,
});

const { status } = await handle(
  new Request("https://acme.example/webhooks/resend", {
    method: "POST",
    body: "{}",
  }),
);

console.log(JSON.stringify({ unsigned: status }));
