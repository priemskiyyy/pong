import { testChannel } from "@priemskiyyy/pong/testing";
import { createEmail } from "src/testing/createEmail.fixture";
import { startResend } from "src/testing/startResend.fixture";
import { test } from "vitest";

testChannel({
  test,
  // Resend only says later, with its webhook, that an address is dead.
  never: ["address-gone"],
  create: async () => {
    const server = await startResend();

    return {
      channel: createEmail(server.url),
      addresses: ["ann@example.com", "bob@example.com", "cleo@example.com"],
      provider: {
        behave: server.behave,
        listTaken: () =>
          server.taken.map((email, index) => ({
            id: `email-${index + 1}`,
            address: email.to,
            text: JSON.stringify(email),
          })),
        countRequests: () => server.requests.length,
      },
      dispose: server.close,
    };
  },
});
