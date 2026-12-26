import { channel } from "@priemskiyyy/pong";
import { z } from "zod";

const send = async (): Promise<never> => {
  throw new Error("There is no provider in this repository");
};

export const channels = {
  push: channel({
    address: z.string(),
    content: ({ title, text, link }) => ({ title, body: text, link }),
    send,
  }),
  sms: channel({
    address: z.string(),
    content: ({ title, link }) => ({ text: `${title} ${link}` }),
    send,
  }),
  email: channel({
    address: z.string(),
    content: ({ title, text, link }) => ({
      subject: title,
      text: `${text}\n\n${link}`,
    }),
    send,
  }),
  inbox: channel({
    address: z.string(),
    content: ({ title, text, link }) => ({ title, text, link }),
    send,
    silent: true,
    inbox: true,
  }),
};
