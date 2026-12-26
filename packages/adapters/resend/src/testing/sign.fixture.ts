import { createHmac } from "node:crypto";
import { SECRET } from "src/testing/SECRET.fixture";

/** A request like the ones that Resend sends, signed by hand, as the Standard Webhooks specification says. */
export const sign = (
  event: object,
  {
    secret = SECRET,
    id = "msg_1",
    time = Math.floor(Date.now() / 1000),
    change = (body) => body,
  }: {
    secret?: string;
    id?: string;
    time?: number;
    /** What somebody does to it on the way. */
    change?: (body: string) => string;
  } = {},
) => {
  const body = JSON.stringify(event);

  const signature = createHmac(
    "sha256",
    Buffer.from(secret.replace("whsec_", ""), "base64"),
  )
    .update(`${id}.${time}.${body}`)
    .digest("base64");

  return new Request("https://app.example/webhooks/resend", {
    method: "POST",
    headers: {
      "svix-id": id,
      "svix-timestamp": `${time}`,
      "svix-signature": `v1,${signature}`,
    },
    body: change(body),
  });
};
