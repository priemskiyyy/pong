import { Phone } from "src/sample/ids/Phone";
import { channel } from "src/utils/channel";

type TwilioOptions = {
  client: () => {
    messages: { create: (message: object) => Promise<{ sid: string }> };
  };
  from: string;
};

export const twilio = ({ client, from }: TwilioOptions) =>
  channel({
    address: Phone,
    content: ({ title, link }) => ({ text: `${title} ${link}` }),
    send: async ({ address, content }) => {
      const { sid } = await client().messages.create({
        from,
        to: address,
        body: content.text,
      });

      return { status: "submitted", id: sid };
    },
    secrets: "allowed",
    confirms: "webhook",
  });
