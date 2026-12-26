import { testChannel } from "@priemskiyyy/pong/testing";
import { expo } from "src/expo";
import { startExpo } from "src/testing/startExpo.fixture";
import { test } from "vitest";

testChannel({
  test,
  // Expo only knows that Apple or Google took it.
  never: ["delivered"],
  create: async () => {
    const server = startExpo();

    return {
      channel: expo({ client: server.client }),
      addresses: [
        { token: "ExponentPushToken[ann]" },
        { token: "ExponentPushToken[bob]" },
        { token: "ExpoPushToken[cleo]" },
      ],
      provider: {
        behave: (how, address) => {
          server.behave(how, address?.token);
        },
        tell: (confirmation, address) => {
          server.tell(confirmation, address?.token);
        },
        listTaken: () =>
          server.taken.map((push) => ({
            address: { token: push.to },
            text: JSON.stringify(push),
          })),
        countRequests: server.countCalls,
      },
      dispose: async () => {},
    };
  },
});
