import { expectOutcome } from "src/testing/channel/expectOutcome";
import type { RegisterChannelTest } from "src/testing/channel/RegisterChannelTest";
import { expectSame } from "src/testing/store/expectSame";

/** What a provider says when it is asked some time later. */
export const registerReceipts = (
  register: RegisterChannelTest,
  isPossible: (said: "delivered" | "refused") => boolean,
) => {
  register(
    "a provider that is asked later says it about the right message",
    async (tested) => {
      const { world, provider, channel } = tested;
      const { confirms } = channel;

      if (typeof confirms !== "object") {
        return;
      }

      const { tell } = provider;
      const [first, second, third] = world.everybody;

      if (tell === undefined) {
        throw new Error(
          "This channel asks its provider for receipts, so the provider of the harness needs a tell",
        );
      }

      for (const { id } of world.everybody) {
        await world.send(id);
      }

      await world.advance("0m");
      tell({ status: "address-gone" }, first?.address);
      tell({ status: "delivered" }, second?.address);
      await world.advance(`${confirms.after / 1000}s`);

      await expectOutcome(tested, "number-1", {
        status: "failed",
        reason: "address-gone",
      });

      await expectOutcome(tested, "number-2", {
        status: isPossible("delivered") ? "delivered" : "submitted",
      });

      // Nobody said anything about this one yet.
      await expectOutcome(tested, "number-3", { status: "submitted" });

      const reason = isPossible("refused") ? "refused" : "address-gone";

      tell({ status: reason }, third?.address);
      await world.advance("1d");

      await expectOutcome(tested, "number-3", { status: "failed", reason });

      expectSame("nobody threw", world.errors.length, 0);
    },
  );
};
