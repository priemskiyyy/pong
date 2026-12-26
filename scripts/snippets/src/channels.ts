import { channel } from "@priemskiyyy/pong";
import { Email, Phone, UserId } from "src/ids";

export const channels = {
  email: channel({
    address: Email,
    content: ({ title, text, link }) => ({
      subject: title,
      text: `${text}\n\n${link}`,
    }),
    send: async ({ key }) => ({ status: "submitted", id: key }),
    secrets: "allowed",
    confirms: "webhook",
  }),
  sms: channel({
    address: Phone,
    content: ({ title, link }) => ({ text: `${title} ${link}` }),
    send: async () => ({ status: "submitted" }),
    secrets: "allowed",
  }),
  inbox: channel({
    address: UserId,
    content: ({ title, text, link }) => ({ title, text, link }),
    send: async () => ({ status: "submitted" }),
    silent: true,
    inbox: true,
  }),
};
