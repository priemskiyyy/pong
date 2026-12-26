import { render, toPlainText } from "react-email";
import { inbox } from "src/sample/channels/inbox";
import { push } from "src/sample/channels/push";
import { resend } from "src/sample/channels/resend";
import { slack } from "src/sample/channels/slack";
import { twilio } from "src/sample/channels/twilio";
import { Basic } from "src/sample/emails/Basic";

const refuse = async () => {
  throw new Error("The sample app has no accounts at real providers");
};

export const channels = {
  push,
  email: resend({
    client: () => ({ emails: { send: refuse } }),
    from: "Acme <hi@acme.com>",
    react: { render, toPlainText },
    template: Basic,
  }),
  sms: twilio({
    client: () => ({ messages: { create: refuse } }),
    from: "Acme",
  }),
  slack: slack({ client: () => ({ chat: { postMessage: refuse } }) }),
  inbox: inbox(),
};
