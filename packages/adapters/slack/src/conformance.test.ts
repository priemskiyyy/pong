import { testChannel } from "@priemskiyyy/pong/testing";
import { slack } from "src/slack";
import { startSlack } from "src/testing/startSlack.fixture";
import { test } from "vitest";

testChannel({
  test,
  // Slack says once whether it posted a message, and never again.
  never: ["delivered"],
  create: async () => {
    const server = await startSlack();

    return {
      channel: slack({ client: server.client }),
      addresses: ["C0ORDERS", "C0ALERTS", "U0ANN"],
      provider: {
        behave: server.behave,
        listTaken: () =>
          server.posted.map((post) => ({
            address: post.channel,
            text: JSON.stringify(post),
            id: post.id,
          })),
        countRequests: server.countRequests,
      },
      dispose: server.close,
    };
  },
});
