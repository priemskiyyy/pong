import { channel } from "src/index";
import { pretend } from "src/laws/pretend.fixture";
import { createProvider } from "src/testing/channel/provider.fixture";
import { toAnswer } from "src/testing/channel/toAnswer.fixture";
import { testChannel } from "src/testing/testChannel";
import type { Answer } from "src/types/Answer";
import type { Channel } from "src/types/Channel";
import type { Confirmation } from "src/types/Confirmation";
import type { Outgoing } from "src/types/Outgoing";
import { describe, expect, test } from "vitest";
import { z } from "zod";

type Provider = ReturnType<typeof createProvider>;
type Receipts = { id: string; confirmation: Confirmation }[];
type Message = Outgoing<string, { title: string }>;

const toPost = ({ address, content }: Message) => ({
  to: address,
  text: content.title,
});

const base = {
  address: z.string(),
  content: ({ title }: { title: string }) => ({ title }),
};

const sendTo =
  ({ post }: Provider) =>
  async (message: Message) => {
    const [said] = await post([toPost(message)], message.key);

    return toAnswer(said);
  };

const sendAllTo =
  ({ post }: Provider) =>
  async ({ key, messages }: { key: string; messages: Message[] }) => {
    const said = await post(messages.map(toPost), key);

    return said.map(toAnswer);
  };

/** Everything that a channel can do. */
const createWhole = (provider: Provider) =>
  channel({
    ...base,
    idempotent: "1d",
    confirms: "webhook",
    send: (message) => sendTo(provider)(message),
    batch: { max: 10, send: (batch) => sendAllTo(provider)(batch) },
  });

const createPlain = (provider: Provider) =>
  channel({
    ...base,
    send: (message) => sendTo(provider)(message),
  });

/** A channel that asks for receipts, and hears what `read` makes of them. */
const ask =
  (
    read: (receipts: Receipts, asked: { id: string }[]) => Receipts = (
      receipts,
    ) => receipts,
  ) =>
  (provider: Provider) =>
    channel({
      ...base,
      send: (message) => sendTo(provider)(message),
      confirms: {
        after: "15m",
        check: async (messages) =>
          read(await provider.listReceipts(messages), messages),
      },
    });

const createHarness =
  (create: (provider: Provider) => Channel<string>) => async () => {
    const provider = createProvider();

    return {
      channel: create(provider),
      addresses: ["address one", "address two", "address three"] satisfies [
        string,
        string,
        string,
      ],
      provider,
      dispose: async () => {},
    };
  };

describe("a channel that can do everything", () => {
  testChannel({ test, create: createHarness(createWhole) });
});

describe("a channel without any option", () => {
  testChannel({ test, create: createHarness(createPlain) });
});

describe("a channel that asks for receipts", () => {
  testChannel({ test, create: createHarness(ask()) });
});

/** The names of all tests that fail for this channel. */
const findFailures = async (
  create: (provider: Provider) => Channel<string>,
) => {
  const failures: string[] = [];
  const running: (() => Promise<void>)[] = [];

  testChannel({
    test: (name, run) => {
      running.push(async () => {
        await run().catch((error: unknown) => {
          failures.push(`${name}: ${error}`);
        });
      });
    },
    create: createHarness(create),
  });

  for (const run of running) {
    await run();
  }

  return failures.map((failure) => failure.split(": ")[0]);
};

/** A channel that says something else than its provider did. */
const change =
  (from: Answer["status"], to: Answer<"webhook">) => (provider: Provider) =>
    channel({
      ...base,
      idempotent: "1d",
      confirms: "webhook",
      send: async (message) => {
        const answer = await sendTo(provider)(message);

        if (answer.status === from) {
          return to;
        }

        return answer;
      },
    });

/** A channel that does not throw when nobody knows. */
const claim = (answer: Answer<"webhook">) => (provider: Provider) =>
  channel({
    ...base,
    idempotent: "1d",
    confirms: "webhook",
    send: (message) => sendTo(provider)(message).catch(() => answer),
  });

/** A channel that hands over a batch in a way of its own. */
const gather =
  (
    sendAll: (
      provider: Provider,
      batch: { key: string; messages: Message[] },
    ) => Promise<Answer[]>,
  ) =>
  (provider: Provider) =>
    channel({
      ...base,
      idempotent: "1d",
      send: (message) => sendTo(provider)(message),
      batch: { max: 10, send: (batch) => sendAll(provider, batch) },
    });

const mistakes: {
  mistake: string;
  create: (provider: Provider) => Channel<string>;
  noticed: string[];
}[] = [
  {
    mistake: "busy is called refused",
    create: change("busy", { status: "rejected", reason: "refused" }),
    noticed: [
      "a provider that is busy is asked again later",
      "a provider that is busy is asked again later, for all of them",
    ],
  },
  {
    mistake: "a dead address is only called refused",
    create: change("rejected", { status: "rejected", reason: "refused" }),
    noticed: [
      "a dead address is called dead",
      "one that is dead does not take the others with it",
    ],
  },
  {
    mistake: "what was refused is asked again and again",
    create: change("rejected", { status: "busy" }),
    noticed: [
      "what the provider refuses is not sent again",
      "a dead address is called dead",
      "one that is refused does not take the others with it",
      "one that is dead does not take the others with it",
    ],
  },
  {
    mistake: "the id is forgotten",
    create: change("submitted", pretend({ status: "submitted" })),
    noticed: [
      "everybody gets their own message",
      "a provider that is busy is asked again later, for all of them",
      "a provider that says more later has an id for each message",
    ],
  },
  {
    mistake: "every message has the same id",
    create: change("submitted", { status: "submitted", id: "the only one" }),
    noticed: ["a provider that says more later has an id for each message"],
  },
  {
    mistake:
      "the id is the key of Pong, and the provider never heard of it as an id",
    create: (provider) =>
      channel({
        ...base,
        idempotent: "1d",
        confirms: "webhook",
        send: async (message) => {
          const answer = await sendTo(provider)(message);

          if (answer.status === "submitted") {
            return { status: "submitted", id: message.key };
          }

          return answer;
        },
      }),
    noticed: ["a provider that says more later has an id for each message"],
  },
  {
    mistake: "a broken connection is called refused",
    create: claim({ status: "rejected", reason: "refused" }),
    noticed: [
      "if the provider breaks, nobody claims to know what happened",
      "if only the answer gets lost, it does not arrive twice",
      "if the answer for all of them gets lost, nobody gets it twice",
    ],
  },
  {
    mistake: "a broken connection is called busy",
    create: claim({ status: "busy" }),
    noticed: [
      "if only the answer gets lost, it does not arrive twice",
      "if the answer for all of them gets lost, nobody gets it twice",
    ],
  },
  {
    mistake: "a broken connection is called submitted",
    create: claim({ status: "submitted", id: "nobody knows it" }),
    noticed: ["if the provider breaks, nobody claims to know what happened"],
  },
  {
    mistake: "the provider never gets the key",
    create: (provider) =>
      channel({
        ...base,
        idempotent: "1d",
        send: (message) =>
          sendTo(provider)({ ...message, key: `${Math.random()}` }),
      }),
    noticed: [
      "if only the answer gets lost, it does not arrive twice",
      "if the answer for all of them gets lost, nobody gets it twice",
    ],
  },
  {
    mistake: "the end of the key is cut off",
    create: (provider) =>
      channel({
        ...base,
        idempotent: "1d",
        send: (message) =>
          sendTo(provider)({
            ...message,
            key: message.key.replace(/\/\d+$/, ""),
          }),
      }),
    noticed: ["one person with several addresses gets it at each of them"],
  },
  {
    mistake: "a receipt is given to another message",
    create: ask((receipts) =>
      receipts.map(({ id }, index) => ({
        id,
        confirmation: receipts.at(index - 1)?.confirmation ?? {
          status: "delivered",
        },
      })),
    ),
    noticed: ["a provider that is asked later says it about the right message"],
  },
  {
    mistake: "a dead address in a receipt is called refused",
    create: ask((receipts) =>
      receipts.map(({ id, confirmation }) => ({
        id,
        confirmation:
          confirmation.status === "address-gone"
            ? { status: "refused" }
            : confirmation,
      })),
    ),
    noticed: ["a provider that is asked later says it about the right message"],
  },
  {
    mistake: "without a receipt, it is called delivered",
    create: ask((receipts, asked) =>
      asked.map(
        ({ id }) =>
          receipts.find((receipt) => receipt.id === id) ?? {
            id,
            confirmation: { status: "delivered" },
          },
      ),
    ),
    noticed: [
      "what the provider takes is submitted, and arrives once",
      "a second message to the same person arrives as well",
      "a provider that is busy is asked again later",
      "a provider that is busy is asked again later, for all of them",
      "a provider that is asked later says it about the right message",
    ],
  },
  {
    mistake: "the title is left out",
    create: (provider) =>
      channel({
        ...base,
        content: () => ({ title: "" }),
        send: (message) => sendTo(provider)(message),
      }),
    noticed: [
      "what the provider takes is submitted, and arrives once",
      "a provider that is busy is asked again later",
      "if only the answer gets lost, it does not arrive twice",
      "everybody gets their own message",
      "a provider that is busy is asked again later, for all of them",
      "one that is refused does not take the others with it",
      "one that is dead does not take the others with it",
      "if the answer for all of them gets lost, nobody gets it twice",
    ],
  },
  {
    mistake: "a batch has no key",
    create: gather((provider, { messages }) =>
      sendAllTo(provider)({ key: `${Math.random()}`, messages }),
    ),
    noticed: ["if the answer for all of them gets lost, nobody gets it twice"],
  },
  {
    mistake: "the answers of a batch come in another order",
    create: gather(async (provider, batch) =>
      (await sendAllTo(provider)(batch)).sort((first, second) =>
        first.status.localeCompare(second.status),
      ),
    ),
    noticed: [
      "one that is refused does not take the others with it",
      "one that is dead does not take the others with it",
    ],
  },
  {
    mistake: "one that is refused speaks for its whole batch",
    create: gather(async (provider, batch) => {
      const answers = await sendAllTo(provider)(batch);
      const refused = answers.find(({ status }) => status === "rejected");

      return answers.map((answer) => refused ?? answer);
    }),
    noticed: [
      "one that is refused does not take the others with it",
      "one that is dead does not take the others with it",
    ],
  },
  {
    mistake: "a batch is many requests",
    create: gather((provider, { messages }) =>
      Promise.all(messages.map(sendTo(provider))),
    ),
    noticed: ["everybody gets their own message"],
  },
  {
    mistake: "everybody in a batch gets the message of the first",
    create: gather((provider, { key, messages }) =>
      sendAllTo(provider)({
        key,
        messages: messages.map((message) => ({
          ...message,
          content: messages[0]?.content ?? message.content,
        })),
      }),
    ),
    noticed: [
      "everybody gets their own message",
      "a provider that is busy is asked again later, for all of them",
      "one that is refused does not take the others with it",
      "one that is dead does not take the others with it",
      "if the answer for all of them gets lost, nobody gets it twice",
    ],
  },
  {
    mistake: "a batch that is too fast is called refused",
    create: gather(async (provider, batch) => {
      const answers = await sendAllTo(provider)(batch);

      return answers.map((answer) => {
        if (answer.status === "busy") {
          return { status: "rejected", reason: "refused" };
        }

        return answer;
      });
    }),
    noticed: ["a provider that is busy is asked again later, for all of them"],
  },
  {
    mistake: "a batch that is too fast throws",
    create: gather(async (provider, batch) => {
      const answers = await sendAllTo(provider)(batch);

      if (answers.some(({ status }) => status === "busy")) {
        throw new Error("Too fast");
      }

      return answers;
    }),
    noticed: ["a provider that is busy is asked again later, for all of them"],
  },
  {
    mistake: "a dead address is only called dead in a batch",
    create: (provider) =>
      channel({
        ...base,
        idempotent: "1d",
        send: async (message) => {
          const answer = await sendTo(provider)(message);

          if (answer.status === "rejected") {
            return { status: "rejected", reason: "refused" };
          }

          return answer;
        },
        batch: { max: 10, send: (batch) => sendAllTo(provider)(batch) },
      }),
    noticed: ["a dead address is called dead"],
  },
  {
    mistake: "a batch forgets the ids",
    create: (provider) =>
      channel({
        ...base,
        idempotent: "1d",
        confirms: "webhook",
        send: (message) => sendTo(provider)(message),
        batch: {
          max: 10,
          send: async (batch) => {
            const answers = await sendAllTo(provider)(batch);

            return answers.map((answer) => {
              if (answer.status === "submitted") {
                return pretend({ status: "submitted" });
              }

              return answer;
            });
          },
        },
      }),
    noticed: [
      "everybody gets their own message",
      "a provider that is busy is asked again later, for all of them",
      "a provider that says more later has an id for each message",
    ],
  },
  {
    mistake: "the key is the address, so whoever got one gets no other",
    create: (provider) =>
      channel({
        ...base,
        idempotent: "1d",
        send: (message) =>
          sendTo(provider)({ ...message, key: message.address }),
      }),
    noticed: ["a second message to the same person arrives as well"],
  },
  {
    mistake: "the address ends up in the log",
    create: (provider) =>
      channel({
        ...base,
        idempotent: "1d",
        send: (message) =>
          sendTo(provider)(message).catch((cause: unknown) => {
            throw new Error(`Nobody knows about ${message.address}`, { cause });
          }),
      }),
    noticed: [
      "if the provider breaks, nobody claims to know what happened",
      "if only the answer gets lost, it does not arrive twice",
      "if the answer for all of them gets lost, nobody gets it twice",
    ],
  },
  {
    mistake: "the text ends up in the log, one error deeper",
    create: (provider) =>
      channel({
        ...base,
        idempotent: "1d",
        send: (message) =>
          sendTo(provider)(message).catch(() => {
            throw new Error("Nobody knows", {
              cause: new Error(message.content.title),
            });
          }),
      }),
    noticed: [
      "if the provider breaks, nobody claims to know what happened",
      "if only the answer gets lost, it does not arrive twice",
      "if the answer for all of them gets lost, nobody gets it twice",
    ],
  },
  {
    mistake: "a batch answers once too often",
    create: gather(async (provider, batch) => [
      ...(await sendAllTo(provider)(batch)),
      { status: "submitted" },
    ]),
    noticed: [
      "everybody gets their own message",
      "a provider that is busy is asked again later, for all of them",
      "one that is refused does not take the others with it",
      "one that is dead does not take the others with it",
      "if the answer for all of them gets lost, nobody gets it twice",
    ],
  },
];

test.each(mistakes)("noticed: $mistake", async ({ create, noticed }) => {
  expect(await findFailures(create)).toEqual(noticed);
});
