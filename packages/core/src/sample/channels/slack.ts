import { channel } from "src/utils/channel";
import { z } from "zod";

type SlackAnswer = { ok: boolean; ts?: string; error?: string };

type SlackOptions = {
  client: () => {
    chat: { postMessage: (message: object) => Promise<SlackAnswer> };
  };
};

export const slack = ({ client }: SlackOptions) =>
  channel({
    address: z.string(),
    content: ({ title, text, link }) => ({
      text: `*${title}*\n${text}\n${link}`,
    }),
    send: async ({ address, content }) => {
      const { ok, ts, error } = await client().chat.postMessage({
        channel: address,
        ...content,
      });

      if (ok) {
        return { status: "submitted", id: ts };
      }

      if (error === "ratelimited") {
        return { status: "busy" };
      }

      if (error === "channel_not_found") {
        return { status: "rejected", reason: "address-gone" };
      }

      return { status: "rejected", reason: "refused" };
    },
    rate: { address: "1/s" },
  });
