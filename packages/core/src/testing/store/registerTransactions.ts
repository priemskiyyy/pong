import { expectSame } from "src/testing/store/expectSame";
import { isWaiting } from "src/testing/store/isWaiting";
import type { Register } from "src/testing/store/Register";
import { toDelivery } from "src/testing/store/toDelivery";
import { toEntry } from "src/testing/store/toEntry";
import { toMember } from "src/testing/store/toMember";
import { toMessage } from "src/testing/store/toMessage";
import type { StoreTransaction } from "src/types/StoreTransaction";

const person = 'user:"bob"';
const link = { person, name: "a.b", channel: "email" };

/** Something in every table. */
const listWrites = ({
  messages,
  deliveries,
  history,
  preferences,
  tokens,
  pace,
}: StoreTransaction): (() => Promise<unknown>)[] => [
  () => messages.insert(toMessage("one")),
  () => deliveries.write(toDelivery("one", { messages: [toMember("one")] })),
  () => history.add([toEntry("one", 1000)]),
  () => preferences.write({ ...link, wanted: true }),
  () => tokens.take({ ...link, token: "token" }),
  () => pace.write({ name: "push", free: 5, person }),
];

const writeAll = async (transaction: StoreTransaction) => {
  for (const write of listWrites(transaction)) {
    await write();
  }
};

const readAll = async (transaction: StoreTransaction) => ({
  messages: (await transaction.messages.read(["one"])).length,
  deliveries: (await transaction.deliveries.lock(["one"])).length,
  history: (await transaction.history.read(["one"])).length,
  preferences: (await transaction.preferences.read(person)).length,
  token: await transaction.tokens.read("token"),
  pace: await transaction.pace.read("push"),
});

const NOTHING = {
  messages: 0,
  deliveries: 0,
  history: 0,
  preferences: 0,
  token: null,
  pace: { free: 0 },
};

const EVERYTHING = {
  messages: 1,
  deliveries: 1,
  history: 1,
  preferences: 1,
  token: link,
  pace: { free: 5 },
};

const failure = new Error("rolled back on purpose");

const ignoreFailure = (error: unknown) => {
  if (error !== failure) {
    throw error;
  }
};

export const registerTransactions = (register: Register) => {
  register("what is committed is there for everybody", async ({ run }) => {
    await run(writeAll);

    expectSame("after the commit", await run(readAll), EVERYTHING);
  });

  register("a transaction sees what it changed itself", async ({ run }) => {
    const seen = await run(async (transaction) => {
      await writeAll(transaction);

      return readAll(transaction);
    });

    expectSame("before the commit", seen, EVERYTHING);
  });

  register(
    "whoever throws leaves nothing, and hears the error",
    async ({ run }) => {
      const hasHeard = await run(async (transaction) => {
        await writeAll(transaction);
        throw failure;
      }).catch((error: unknown) => error === failure);

      expectSame("the error comes back", hasHeard, true);
      expectSame("after the rollback", await run(readAll), NOTHING);
    },
  );

  register("nobody sees what is not committed", async ({ run, createGate }) => {
    const written = createGate();
    const looked = createGate();

    const writing = run(async (transaction) => {
      await writeAll(transaction);
      written.open();
      await looked.opened;
    });

    await written.opened;

    const seen = await run(async (transaction) => ({
      messages: await transaction.messages.read(["one"]),
      history: await transaction.history.read(["one"]),
      preferences: await transaction.preferences.read(person),
      due: await transaction.deliveries.due({
        known: { channel: "push", names: ["chat.newMessage"] },
        kinds: ["activity"],
        now: 5000,
      }),
    }));

    looked.open();
    await writing;

    expectSame("before the commit", seen, {
      messages: [],
      history: [],
      preferences: [],
      due: null,
    });
  });

  register(
    "what is written in a transaction of the app commits with it",
    async ({ run, join }) => {
      await join(writeAll);

      expectSame("after the commit", await run(readAll), EVERYTHING);
    },
  );

  register(
    "what is written in a transaction of the app is rolled back with it",
    async ({ run, join }) => {
      await join(async (transaction) => {
        await writeAll(transaction);
        throw failure;
      }).catch(ignoreFailure);

      expectSame("after the rollback", await run(readAll), NOTHING);
    },
  );

  register(
    "whatever comes after the end of a transaction of the app is refused",
    async ({ run, join }) => {
      const kept: StoreTransaction[] = [];

      await join(async (transaction) => {
        kept.push(transaction);
        await transaction.messages.read([]);
      });
      await join(async (transaction) => {
        kept.push(transaction);
        await transaction.messages.read([]);
        throw failure;
      }).catch(ignoreFailure);

      for (const transaction of kept) {
        for (const write of listWrites(transaction)) {
          const isRefused = await write().then(
            () => false,
            () => true,
          );

          expectSame(`${write}`, isRefused, true);
        }
      }

      expectSame("nothing was written", await run(readAll), NOTHING);
    },
  );

  register(
    "whoever wants a name that is locked waits for the end of the transaction",
    async ({ run, join, createGate }) => {
      const locked = createGate();
      const finished = createGate();
      const order: string[] = [];

      const first = join(async (transaction) => {
        await transaction.lock("a name");
        // The same transaction may ask again.
        await transaction.lock("a name");
        locked.open();
        await finished.opened;
        order.push("first");
      });

      await locked.opened;

      const second = run(async (transaction) => {
        await transaction.lock("a name");
        order.push("second");
      });

      await run((transaction) => transaction.lock("another name"));
      expectSame("the second one waits", await isWaiting(second), true);
      finished.open();
      await Promise.all([first, second]);
      expectSame("one after the other", order, ["first", "second"]);
    },
  );

  register(
    "two that wait for each other both get through",
    async ({ run, createGate }) => {
      const gates = { one: createGate(), two: createGate() };

      const cross = (mine: "one" | "two", other: "one" | "two") =>
        run(async (transaction) => {
          await transaction.lock(mine);
          gates[mine].open();
          await gates[other].opened;
          await transaction.lock(other);
        });

      await Promise.all([cross("one", "two"), cross("two", "one")]);
    },
  );
};
