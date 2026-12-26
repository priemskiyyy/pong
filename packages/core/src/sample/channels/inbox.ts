import { UserId } from "src/sample/ids/UserId";
import { channel } from "src/utils/channel";

export const inbox = () =>
  channel({
    address: UserId,
    content: ({ title, text, link }) => ({ title, text, link }),
    send: async () => ({ status: "submitted" }),
    silent: true,
    inbox: true,
  });
