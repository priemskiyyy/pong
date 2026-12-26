import { expectOutcome } from "src/testing/channel/expectOutcome";
import { expectTaken } from "src/testing/channel/expectTaken";
import type { RegisterChannelTest } from "src/testing/channel/RegisterChannelTest";
import { expectSame } from "src/testing/store/expectSame";
import type { Trouble } from "src/types/Trouble";

/** What a provider says clearly. */
export const registerAnswers = (
  register: RegisterChannelTest,
  isPossible: (trouble: Trouble) => boolean,
) => {
  register(
    "what the provider takes is submitted, and arrives once",
    async (tested) => {
      const { world } = tested;

      await world.send("number-1");
      await world.advance("1d");

      await expectOutcome(tested, "number-1", { status: "submitted" });
      expectTaken(tested, ["number-1"]);
    },
  );

  register(
    "a second message to the same person arrives as well",
    async (tested) => {
      const { world, provider } = tested;

      await world.send("number-1");
      await world.advance("1h");
      await world.send("number-1", "welcome");
      await world.advance("1h");

      await expectOutcome(tested, "number-1", { status: "submitted" });
      expectSame("how many arrived", provider.listTaken().length, 2);
    },
  );

  register("a provider that is busy is asked again later", async (tested) => {
    const { world, provider } = tested;

    provider.behave("busy");
    await world.send("number-1");
    await world.advance("0m");

    await expectOutcome(tested, "number-1", { status: "pending" });
    expectSame("it did ask", provider.countRequests(), 1);
    expectSame("nobody threw", world.errors.length, 0);

    provider.behave("works");
    await world.advance("1d");

    await expectOutcome(tested, "number-1", { status: "submitted" });
    expectTaken(tested, ["number-1"]);
  });

  if (isPossible("refused")) {
    register("what the provider refuses is not sent again", async (tested) => {
      const { world, provider } = tested;

      provider.behave("refused");
      await world.send("number-1");
      await world.advance("0m");

      await expectOutcome(tested, "number-1", {
        status: "failed",
        reason: "refused",
      });

      provider.behave("works");
      await world.advance("1d");

      expectSame("it asked once", provider.countRequests(), 1);
    });
  }

  if (isPossible("address-gone")) {
    register("a dead address is called dead", async (tested) => {
      const { world, provider } = tested;
      const [first] = world.everybody;

      provider.behave("address-gone", first?.address);
      await world.send("number-1");
      await world.advance("0m");

      await expectOutcome(tested, "number-1", {
        status: "failed",
        reason: "address-gone",
      });
    });
  }
};
