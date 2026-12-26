import { expectOutcome } from "src/testing/channel/expectOutcome";
import { expectPrivate } from "src/testing/channel/expectPrivate";
import { expectTaken } from "src/testing/channel/expectTaken";
import { expectUnknown } from "src/testing/channel/expectUnknown";
import type { RegisterChannelTest } from "src/testing/channel/RegisterChannelTest";
import { expectSame } from "src/testing/store/expectSame";

/** What nobody knows. Only a provider that remembers the key may be asked again. */
export const registerDoubts = (register: RegisterChannelTest) => {
  register(
    "if the provider breaks, nobody claims to know what happened",
    async (tested) => {
      const { world, provider, channel } = tested;

      provider.behave("timeout");
      await world.send("number-1");
      await world.advance("0m");
      expectPrivate(tested);

      if (channel.remembers === null) {
        await expectUnknown(tested, "number-1");

        provider.behave("works");
        await world.advance("1d");

        expectSame("it is never sent again", provider.countRequests(), 1);

        return;
      }

      await expectOutcome(tested, "number-1", { status: "pending" });

      provider.behave("works");
      await world.advance("1h");

      await expectOutcome(tested, "number-1", { status: "submitted" });
      expectTaken(tested, ["number-1"]);
    },
  );

  register(
    "if only the answer gets lost, it does not arrive twice",
    async (tested) => {
      const { world, provider, channel } = tested;

      provider.behave("crash-after-submit");
      await world.send("number-1");
      await world.advance("0m");
      expectPrivate(tested);
      provider.behave("works");
      await world.advance("1h");

      if (channel.remembers === null) {
        await expectUnknown(tested, "number-1");
      } else {
        await expectOutcome(tested, "number-1", { status: "submitted" });
      }

      expectTaken(tested, ["number-1"]);
    },
  );
};
