import { channel } from "src/index";
import type { ChannelHarness } from "src/testing/channel/ChannelHarness";
import { createProvider } from "src/testing/channel/provider.fixture";
import { toAnswer } from "src/testing/channel/toAnswer.fixture";
import { testChannel } from "src/testing/testChannel";
import type { Channel } from "src/types/Channel";
import type { Confirmation } from "src/types/Confirmation";
import type { Outgoing } from "src/types/Outgoing";
import { describe, test } from "vitest";
import { z } from "zod";

type Provider = ReturnType<typeof createProvider>;

const base = {
  address: z.string(),
  content: ({ title }: { title: string }) => ({ title }),
};

const sendTo =
  ({ post }: Provider) =>
  async ({ key, address, content }: Outgoing<string, { title: string }>) => {
    const [said] = await post([{ to: address, text: content.title }], key);

    return toAnswer(said);
  };

const createHarness =
  (create: (provider: Provider) => Channel<string>) =>
  async (): Promise<ChannelHarness<string>> => {
    const provider = createProvider();

    return {
      channel: create(provider),
      addresses: ["address one", "address two", "address three"],
      provider,
      dispose: async () => {},
    };
  };

// Nothing is wrong with any of these, so testChannel() may not complain.
describe.each(["10/s", "1/s"] satisfies `${number}/s`[])(
  "a channel that knows its rate, %s",
  (total) => {
    testChannel({
      test,
      create: createHarness((provider) =>
        channel({
          ...base,
          idempotent: "1d",
          rate: { total },
          send: sendTo(provider),
        }),
      ),
    });
  },
);

describe("a channel that waits less than Pong does, and says that it was a timeout", () => {
  testChannel({
    test,
    create: createHarness((provider) =>
      channel({
        ...base,
        send: (message) =>
          sendTo(provider)(message).catch(() => {
            throw new DOMException("It took too long", "TimeoutError");
          }),
      }),
    ),
  });
});

describe("a channel that shows only the text, and not the title", () => {
  testChannel({
    test,
    create: createHarness(({ post }) =>
      channel({
        ...base,
        idempotent: "1d",
        content: ({ text, link }) => ({ text: `${text} ${link}` }),
        send: async ({ key, address, content }) => {
          const [said] = await post([{ to: address, text: content.text }], key);

          return toAnswer(said);
        },
      }),
    ),
  });
});

describe("an address with two fields, and the harness gives them back in another order", () => {
  type Chat = { team: string; chat: string };

  const toName = ({ team, chat }: Chat) => `${team}/${chat}`;

  testChannel({
    test,
    create: async (): Promise<ChannelHarness<Chat>> => {
      const { post, behave, listTaken, countRequests } = createProvider();

      return {
        channel: channel({
          ...base,
          idempotent: "1d",
          address: z.object({ team: z.string(), chat: z.string() }),
          send: async ({ key, address, content }) => {
            const [said] = await post(
              [{ to: toName(address), text: content.title }],
              key,
            );

            return toAnswer(said);
          },
        }),
        addresses: [
          { team: "a", chat: "1" },
          { team: "a", chat: "2" },
          { team: "a", chat: "3" },
        ],
        provider: {
          behave: (how, address) => {
            behave(how, address && toName(address));
          },
          listTaken: () =>
            listTaken().map(({ address, text }) => {
              const [team = "", chat = ""] = address.split("/");

              return { address: { chat, team }, text };
            }),
          countRequests,
        },
        dispose: async () => {},
      };
    },
  });
});

describe("a provider that only knows later that something arrived, or that an address is dead", () => {
  const toConfirmation = (isDead: boolean): Confirmation => {
    if (isDead) {
      return { status: "address-gone" };
    }

    return { status: "delivered" };
  };

  testChannel({
    test,
    never: ["refused", "address-gone"],
    create: createHarness((provider) =>
      channel({
        ...base,
        idempotent: "1d",
        send: sendTo(provider),
        confirms: {
          after: "15m",
          check: async (messages) => {
            const receipts = await provider.listReceipts(messages);

            return receipts.map(({ id, confirmation }) => ({
              id,
              confirmation: toConfirmation(
                confirmation.status === "address-gone",
              ),
            }));
          },
        },
      }),
    ),
  });
});
