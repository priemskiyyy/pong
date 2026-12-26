import { memory, Pong } from "@priemskiyyy/pong";
import { twilio, twilioWebhook } from "@priemskiyyy/pong-twilio";
import Twilio from "twilio";

// The same for somebody who sends SMS. Its SDK is CommonJS, and Node finds only its default export, although the types name more.

const client = () => Twilio("AC00000000000000000000000000000000", "token");

const pong = new Pong({
  store: memory(),
  channels: { sms: twilio({ client, from: "Acme" }) },
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "Europe/Berlin",
        addresses: { sms: "+15551234567" },
      })),
  },
  plugins: [],
  mode: "live",
});

const handle = twilioWebhook({
  authToken: "token",
  url: "https://acme.example/webhooks/twilio",
  validate: Twilio.validateRequest,
  confirm: pong.confirm.sms,
});

const { status } = await handle(
  new Request("https://acme.example/webhooks/twilio", {
    method: "POST",
    body: "MessageStatus=delivered",
  }),
);

console.log(
  JSON.stringify({ sends: typeof client().messages.create, unsigned: status }),
);
