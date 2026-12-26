import { expectOutcome } from "src/testing/channel/expectOutcome";
import { expectPrivate } from "src/testing/channel/expectPrivate";
import { expectTaken } from "src/testing/channel/expectTaken";
import type { RegisterChannelTest } from "src/testing/channel/RegisterChannelTest";
import type { TestedChannel } from "src/testing/channel/TestedChannel";
import { toText } from "src/testing/channel/toText";
import { expectSame } from "src/testing/store/expectSame";
import type { Trouble } from "src/types/Trouble";

const everybody = ["number-1", "number-2", "number-3"];

const FAILURES = new Map<"refused" | "address-gone", string>([
  ["refused", "that is refused"],
  ["address-gone", "that is dead"],
]);

const sendAll = async ({ world }: TestedChannel) => {
  for (const id of everybody) {
    await world.send(id);
  }

  await world.advance("0m");
};

/** The id by which the provider talks about a message later. */
const readId = async (
  { world }: TestedChannel,
  ...message: Parameters<TestedChannel["world"]["explain"]>
) => {
  const outcome = await world.explain(...message);

  if (outcome?.status !== "submitted" || !outcome.id) {
    throw new Error(
      "The channel has to answer with the id by which the provider talks about this message later, alone and in a batch",
    );
  }

  return outcome.id;
};

/** Three at once. In one request if the channel can do that, and nobody notices the difference. */
export const registerTogether = (
  register: RegisterChannelTest,
  isPossible: (trouble: Trouble) => boolean,
) => {
  register("everybody gets their own message", async (tested) => {
    await sendAll(tested);

    for (const id of everybody) {
      await expectOutcome(tested, id, { status: "submitted" });
    }

    expectTaken(tested, everybody);
    expectSame("nobody threw", tested.world.errors.length, 0);

    if (tested.channel.batch !== null) {
      expectSame("all in one request", tested.provider.countRequests(), 1);
    }
  });

  register(
    "one person with several addresses gets it at each of them",
    async (tested) => {
      const { world, provider } = tested;

      await world.send(world.everywhere);
      await world.advance("0m");
      await expectOutcome(tested, world.everywhere, { status: "submitted" });

      expectSame(
        "where it arrived, in any order",
        provider
          .listTaken()
          .map(({ address }) => toText(address))
          .sort(),
        world.everybody.map(({ address }) => toText(address)).sort(),
      );
    },
  );

  register(
    "a provider that is busy is asked again later, for all of them",
    async (tested) => {
      const { world, provider } = tested;

      provider.behave("busy");
      await sendAll(tested);

      for (const id of everybody) {
        await expectOutcome(tested, id, { status: "pending" });
      }

      provider.behave("works");
      await world.advance("1d");

      for (const id of everybody) {
        await expectOutcome(tested, id, { status: "submitted" });
      }

      expectTaken(tested, everybody);
      expectSame("nobody threw", world.errors.length, 0);
    },
  );

  register(
    "a provider that says more later has an id for each message",
    async (tested) => {
      const { world, provider, channel } = tested;

      if (channel.confirms === "never") {
        return;
      }

      await sendAll(tested);

      // Alone, because that can be another way.
      for (const id of everybody) {
        await world.send(id, "welcome");
        await world.advance("0m");
      }

      const ids = new Set<string>();

      for (const { id, address } of world.everybody) {
        const mine = [
          await readId(tested, id, "hello"),
          await readId(tested, id, "welcome"),
        ];

        mine.forEach((one) => ids.add(one));

        const known = provider
          .listTaken()
          .filter((one) => toText(one.address) === toText(address))
          .flatMap((one) => one.id ?? []);

        if (known.length > 0) {
          expectSame(
            `the ids that the provider has for ${id}, in any order`,
            mine.sort(),
            known.sort(),
          );
        }
      }

      expectSame("six different ids", ids.size, 6);
    },
  );

  for (const [reason, name] of FAILURES) {
    if (isPossible(reason)) {
      register(
        `one ${name} does not take the others with it`,
        async (tested) => {
          const { world, provider } = tested;
          const [, second] = world.everybody;

          provider.behave(reason, second?.address);
          await sendAll(tested);

          await expectOutcome(tested, "number-1", { status: "submitted" });
          await expectOutcome(tested, "number-2", { status: "failed", reason });
          await expectOutcome(tested, "number-3", { status: "submitted" });
          expectTaken(tested, ["number-1", "number-3"]);
        },
      );
    }
  }

  register(
    "if the answer for all of them gets lost, nobody gets it twice",
    async (tested) => {
      const { world, provider, channel } = tested;

      provider.behave("crash-after-submit");
      await sendAll(tested);
      expectPrivate(tested);
      provider.behave("works");
      await world.advance("1h");

      const status = channel.remembers === null ? "indeterminate" : "submitted";

      for (const id of everybody) {
        const outcome = await world.explain(id);

        expectSame(`what became of ${id}`, outcome?.status, status);
      }

      expectTaken(tested, everybody);
    },
  );
};
