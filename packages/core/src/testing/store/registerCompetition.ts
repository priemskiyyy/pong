import { compete } from "src/testing/store/compete";
import { expectSame } from "src/testing/store/expectSame";
import { isWaiting } from "src/testing/store/isWaiting";
import type { Register } from "src/testing/store/Register";
import { toDelivery } from "src/testing/store/toDelivery";
import { toMessage } from "src/testing/store/toMessage";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

const push = { channel: "push", names: ["chat.newMessage"] };
const now = 5000;

type Taking = {
  what: string;
  written: StoredDelivery;
  take: (
    deliveries: StoreTransaction["deliveries"],
  ) => Promise<StoredDelivery | null>;
};

const takings: Taking[] = [
  {
    what: "what is due",
    written: toDelivery("one"),
    take: (deliveries) =>
      deliveries.due({ known: push, kinds: ["activity"], now }),
  },
  {
    what: "what a dead worker had",
    written: toDelivery("one", {
      lifecycle: { state: "claimed", lease: { id: "lease", until: 1000 } },
    }),
    take: (deliveries) => deliveries.abandoned({ now }),
  },
  {
    what: "what nobody knows",
    written: toDelivery("one", { channel: "pigeon" }),
    take: (deliveries) => deliveries.unknown({ known: [push], before: now }),
  },
  {
    what: "what a provider can be asked about",
    written: toDelivery("one", {
      lifecycle: { state: "done", left: 1, receipts: [], asks: now },
    }),
    take: async (deliveries) => {
      const [found] = await deliveries.unconfirmed({
        channel: "push",
        now,
        max: 10,
      });

      return found ?? null;
    },
  },
];

/** Two transactions at the same time, and one of them has something that the other one wants. */
export const registerCompetition = (register: Register) => {
  for (const { what, written, take } of takings) {
    register(
      `whoever looks for ${what} skips what somebody has locked`,
      async (tested) => {
        await tested.run(({ deliveries }) => deliveries.write(written));

        const { second, hasWaited } = await compete(
          tested,
          ({ deliveries }) => deliveries.lock(["one"]),
          ({ deliveries }) => take(deliveries),
        );

        expectSame(
          "nothing, and at once",
          { second, hasWaited },
          {
            second: null,
            hasWaited: false,
          },
        );

        const found = await tested.run(({ deliveries }) => take(deliveries));

        expectSame("found when it is free again", found?.id, "one");
      },
    );
  }

  register(
    "whoever takes a code leaves the rest to the others",
    async (tested) => {
      await tested.run(async ({ deliveries }) => {
        await deliveries.write(toDelivery("later"));
        await deliveries.write(
          toDelivery("code", {
            notification: { name: "chat.newMessage", kind: "urgent" },
          }),
        );
      });

      const take = async ({ deliveries }: StoreTransaction) => {
        const found = await deliveries.due({
          known: push,
          kinds: ["urgent", "activity", "news"],
          now,
        });

        return found?.id;
      };

      const { first, second } = await compete(tested, take, take);

      expectSame("one each", [first, second], ["code", "later"]);
    },
  );

  register(
    "everybody locks in the same order: by person, and then by id",
    async ({ run, createGate }) => {
      const locked = createGate();
      const looked = createGate();

      await run(async ({ deliveries }) => {
        // As text, a large letter comes before all small ones.
        await deliveries.write(toDelivery("3", { person: "Zoe" }));
        await deliveries.write(toDelivery("2", { person: "bob" }));
        await deliveries.write(toDelivery("1", { person: "bob" }));
      });

      const holding = run(async ({ deliveries }) => {
        await deliveries.lock(["1"]);
        locked.open();
        await looked.opened;
      });

      await locked.opened;

      const waiting = run(({ deliveries }) => deliveries.lock(["2", "1", "3"]));

      expectSame("it waits for the first", await isWaiting(waiting), true);

      const free = await run(({ deliveries }) =>
        deliveries.tryLock(["1", "2", "3"]),
      );

      looked.open();
      await Promise.all([holding, waiting]);

      expectSame(
        "it has Zoe's already, and not yet the second one of Bob",
        free.map(({ id }) => id),
        ["2"],
      );
    },
  );

  register("whoever writes a delivery waits for its lock", async (tested) => {
    await tested.run(({ deliveries }) => deliveries.write(toDelivery("one")));

    const { hasWaited } = await compete(
      tested,
      ({ deliveries }) => deliveries.lock(["one"]),
      ({ deliveries }) => deliveries.write(toDelivery("one", { due: 7 })),
    );

    expectSame("it waits", hasWaited, true);
  });

  register(
    "two that change different fields of a message both count",
    async (tested) => {
      await tested.run(({ messages }) => messages.insert(toMessage("one")));

      await compete(
        tested,
        ({ messages }) => messages.change("one", { seen: 7 }),
        ({ messages }) => messages.change("one", { group: "group" }),
      );

      expectSame(
        "both",
        await tested.run(({ messages }) => messages.read(["one"])),
        [toMessage("one", { seen: 7, group: "group" })],
      );
    },
  );

  register(
    "whoever waits for a key does not find one that was given up meanwhile",
    async (tested) => {
      const { id, name, person } = toMessage("one");

      await tested.run(({ messages }) =>
        messages.insert(toMessage(id, { key: "key" })),
      );

      const { second } = await compete(
        tested,
        ({ messages }) => messages.change(id, { key: null }),
        ({ messages }) =>
          messages.withKey({ names: [name], person, key: "key" }),
      );

      expectSame("nobody has it", second, null);
    },
  );

  register("two that ask for a link to leave get the same", async (tested) => {
    const link = { person: 'user:"bob"', name: "a.b", channel: "email" };

    const { first, second } = await compete(
      tested,
      ({ tokens }) => tokens.take({ ...link, token: "first" }),
      ({ tokens }) => tokens.take({ ...link, token: "second" }),
    );

    expectSame("one link", [first, second], ["first", "first"]);
  });

  register(
    "a transaction sees what others committed after it began",
    async ({ run }) => {
      const seen = await run(async (outer) => {
        const before = await outer.messages.read(["one"]);

        await run(({ messages }) => messages.insert(toMessage("one")));

        const after = await outer.messages.read(["one"]);

        return [before.length, after.length];
      });

      expectSame("not there, and then there", seen, [0, 1]);
    },
  );
};
