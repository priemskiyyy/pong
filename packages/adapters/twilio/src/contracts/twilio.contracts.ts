import { link, memory, Pong, secret, secrets } from "@priemskiyyy/pong";
import { twilio, twilioWebhook } from "src/index";
import type { SmsContent } from "src/index";
import Twilio from "twilio";
import { z } from "zod";

const vault = {
  seal: async (plain: string) => plain,
  open: async (sealed: string) => sealed,
};

const client = () => Twilio("AC1", "token");
const channels = { sms: twilio({ client, from: "Acme" }) };
const person = { locale: "en", zone: "UTC" };

const pong = new Pong({
  store: memory(),
  channels,
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({ ...person, id, addresses: { sms: "+15551234567" } })),
  },
  plugins: [secrets(vault)],
  mode: "live",
});

const opens = link("https://a.example");
const own = (content: SmsContent) => content;

/** What an SMS may be. */
export const verifySms = () => {
  pong.notification({
    kind: "urgent",
    to: "user",
    access: "everyone",
    data: { code: secret(z.string()) },
    channels: { sms: { content: ({ code }) => ({ text: `Code ${code}` }) } },
    expires: "10m",
    content: () => ({ title: "", text: "", opens }),
  });

  pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: {},
    channels: {
      sms: {
        // @ts-expect-error a title: an SMS has only a text
        content: () => own({ title: "", text: "" }),
      },
    },
    content: () => ({ title: "", text: "", opens }),
  });
};

/** What `twilio()` and `twilioWebhook()` need. */
export const verifyOptions = () => {
  twilio({ client, from: { messagingServiceSid: "MG1" }, rate: "10/s" });

  // @ts-expect-error nobody says who sends it
  twilio({ client });

  // @ts-expect-error a client that is there before anybody sends something
  twilio({ client: client(), from: "Acme" });

  twilioWebhook({
    authToken: "token",
    url: "https://acme.example/webhooks/twilio",
    validate: Twilio.validateRequest,
    confirm: pong.confirm.sms,
  });

  // @ts-expect-error nobody checks who says it
  twilioWebhook({
    authToken: "token",
    url: "https://acme.example/webhooks/twilio",
    confirm: pong.confirm.sms,
  });
};
