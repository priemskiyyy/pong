import { testChannel } from "@priemskiyyy/pong/testing";
import { startTwilio } from "src/testing/startTwilio.fixture";
import { twilio } from "src/twilio";
import { test } from "vitest";

testChannel({
  test,
  create: async () => {
    const server = await startTwilio();

    return {
      channel: twilio({ client: server.client, from: "Acme" }),
      addresses: ["+15551234567", "+4915112345678", "+447700900123"],
      provider: {
        behave: server.behave,
        listTaken: () =>
          server.taken.map((sms) => ({
            address: sms.To,
            text: JSON.stringify(sms),
            id: sms.id,
          })),
        countRequests: server.countRequests,
      },
      dispose: server.close,
    };
  },
});
