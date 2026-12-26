import { askInTurn } from "src/testing/store/askInTurn";
import { compete } from "src/testing/store/compete";
import { expectSame } from "src/testing/store/expectSame";
import { leave } from "src/testing/store/leave";
import type { Register } from "src/testing/store/Register";
import { request } from "src/testing/store/request";
import type { Tested } from "src/testing/store/Tested";
import { toBatch } from "src/testing/store/toBatch";
import { toDelivery } from "src/testing/store/toDelivery";
import { toEntry } from "src/testing/store/toEntry";
import { toMember } from "src/testing/store/toMember";
import { toMessage } from "src/testing/store/toMessage";
import type { BatchLifecycle } from "src/types/internal/BatchLifecycle";
import type { Lifecycle } from "src/types/internal/Lifecycle";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredMessage } from "src/types/StoredMessage";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** One message with one delivery. If nobody says something else, it left at 2000, and then nothing happened any more. */
const writeOne = async (
  { messages, deliveries, history }: StoreTransaction,
  id: string,
  change: {
    message?: Partial<StoredMessage>;
    delivery?: Partial<StoredDelivery>;
    last?: number;
  } = {},
) => {
  await messages.insert(toMessage(id, change.message));
  await deliveries.write(
    toDelivery(`delivery of ${id}`, {
      ...leave(2000),
      messages: [toMember(id)],
      ...change.delivery,
    }),
  );
  await history.add([toEntry(id, change.last ?? 2000)]);
};

const now = 9000;

const cleanUp = (
  { run }: Tested,
  which: { now?: number; messages?: number; keys?: number; max?: number } = {},
) =>
  run((transaction) =>
    transaction.cleanUp({ now, messages: 5000, keys: 0, max: 9, ...which }),
  );

/** What is left of a message: itself, with or without its data, its deliveries and its history. */
const look = ({ run }: Tested, id: string) =>
  run(async ({ messages, deliveries, history }) => {
    const [message] = await messages.read([id]);

    return {
      hasData: message === undefined ? null : message.data !== null,
      deliveries: (await deliveries.withMessages([id])).length,
      history: (await history.read([id])).length,
    };
  });

const whole = { hasData: true, deliveries: 1, history: 1 };
const empty = { hasData: false, deliveries: 0, history: 0 };
const nothing = { hasData: null, deliveries: 0, history: 0 };

/** What a store does with what is long over. */
export const registerCleaning = (register: Register) => {
  register(
    "of a message that is long over, only its key is left",
    async (tested) => {
      await tested.run((transaction) =>
        writeOne(transaction, "over", {
          message: {
            key: "key",
            group: "room",
            seen: 3000,
            trace: "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01",
          },
        }),
      );

      expectSame("one was found", await cleanUp(tested), {
        messages: 1,
        keys: 0,
        paces: 0,
        batches: 0,
      });
      expectSame("nothing else is left", await look(tested, "over"), empty);

      const which = { names: ["chat.newMessage"], person: 'user:"bob"' };

      const left = await tested.run(async ({ messages }) => ({
        same: await messages.withKey({ ...which, key: "key" }),
        found: await messages.find({ ...which, data: {} }),
        count: await messages.count({ ...which, after: 0 }),
      }));

      expectSame(
        "its key is",
        left.same,
        toMessage("over", { key: "key", data: null, seen: 3000 }),
      );
      expectSame("nobody finds it by its data", left.found, []);
      expectSame("it still counts", left.count, 1);
      expectSame("it is over only once", await cleanUp(tested), {
        messages: 0,
        keys: 0,
        paces: 0,
        batches: 0,
      });
    },
  );

  register("what is not over stays as it is", async (tested) => {
    const lease = { id: "lease", until: 9000 };

    await tested.run(async (transaction) => {
      await writeOne(transaction, "young", { message: { sent: 6000 } });
      await writeOne(transaction, "bounced later", { last: 6000 });
      await writeOne(transaction, "planned", {
        delivery: { due: 99_000, lifecycle: { state: "pending" } },
      });
      await writeOne(transaction, "prepared", {
        delivery: { lifecycle: { state: "claimed", lease } },
      });
    });

    expectSame("nothing was found", await cleanUp(tested), {
      messages: 0,
      keys: 0,
      paces: 0,
      batches: 0,
    });

    for (const id of ["young", "bounced later", "planned", "prepared"]) {
      expectSame(id, await look(tested, id), whole);
    }
  });

  register(
    "a message waits on one channel, so what left on the other one stays, too",
    async (tested) => {
      await tested.run(async (transaction) => {
        await writeOne(transaction, "one");
        await transaction.deliveries.write(
          toDelivery("another", { messages: [toMember("one")] }),
        );
      });

      expectSame("nothing was found", await cleanUp(tested), {
        messages: 0,
        keys: 0,
        paces: 0,
        batches: 0,
      });
      expectSame("both are there", await look(tested, "one"), {
        ...whole,
        deliveries: 2,
      });
    },
  );

  register(
    "a delivery stays as long as one of its messages does",
    async (tested) => {
      await tested.run(async (transaction) => {
        const both = { id: "both", messages: [toMember("1"), toMember("2")] };

        await writeOne(transaction, "1", { delivery: both });
        await writeOne(transaction, "2", { delivery: both, last: 6000 });
      });

      expectSame("only the first one", await cleanUp(tested), {
        messages: 1,
        keys: 0,
        paces: 0,
        batches: 0,
      });
      expectSame("it is gone", await look(tested, "1"), empty);
      expectSame("the second one is not", await look(tested, "2"), whole);
      expectSame("later", await cleanUp(tested, { messages: 7000 }), {
        messages: 1,
        keys: 0,
        paces: 0,
        batches: 0,
      });
      expectSame("neither is left", await look(tested, "2"), empty);
      expectSame(
        "and nothing of the delivery",
        await tested.run(({ deliveries }) => deliveries.lock(["both"])),
        [],
      );
    },
  );

  register("a key is deleted later than its message", async (tested) => {
    await tested.run(async (transaction) => {
      await writeOne(transaction, "first");
      await writeOne(transaction, "second", { last: 5500 });
      await writeOne(transaction, "waits", {
        delivery: { lifecycle: { state: "pending" } },
      });
    });

    await cleanUp(tested, { now: 9000 });
    await cleanUp(tested, { now: 9500, messages: 5600 });

    expectSame("too early", await cleanUp(tested, { keys: 9000 }), {
      messages: 0,
      keys: 0,
      paces: 0,
      batches: 0,
    });
    expectSame("one key", await cleanUp(tested, { keys: 9200 }), {
      messages: 0,
      keys: 1,
      paces: 0,
      batches: 0,
    });
    expectSame("it is gone", await look(tested, "first"), nothing);
    expectSame("the other one is not", await look(tested, "second"), empty);
    expectSame("what waits stays whole", await look(tested, "waits"), whole);
  });

  register(
    "no more than somebody asks for, the oldest first",
    async (tested) => {
      await tested.run(async (transaction) => {
        for (const sent of [3, 1, 2]) {
          await writeOne(transaction, `${sent}`, { message: { sent } });
        }
      });

      expectSame("two", await cleanUp(tested, { max: 2 }), {
        messages: 2,
        keys: 0,
        paces: 0,
        batches: 0,
      });
      expectSame("the first", await look(tested, "1"), empty);
      expectSame("the second", await look(tested, "2"), empty);
      expectSame("the youngest is left", await look(tested, "3"), whole);
      expectSame("one of each", await cleanUp(tested, { keys: 9001, max: 1 }), {
        messages: 1,
        keys: 1,
        paces: 0,
        batches: 0,
      });
    },
  );

  register("whatever somebody holds is left alone", async (tested) => {
    await tested.run(async (transaction) => {
      await writeOne(transaction, "message");
      await writeOne(transaction, "delivery");
      await writeOne(transaction, "free");
    });

    const { second, hasWaited } = await compete(
      tested,
      async ({ messages, deliveries }) => {
        await messages.change("message", { seen: 7 });
        await deliveries.lock(["delivery of delivery"]);
      },
      (transaction) =>
        transaction.cleanUp({ now, messages: 5000, keys: 0, max: 9 }),
    );

    expectSame("it did not wait", hasWaited, false);
    expectSame("only the free one", second, {
      messages: 1,
      keys: 0,
      paces: 0,
      batches: 0,
    });
    expectSame("the message", await look(tested, "message"), whole);
    expectSame("the delivery", await look(tested, "delivery"), whole);
    expectSame("the free one", await look(tested, "free"), empty);
  });

  register(
    "a speed is deleted when it says nothing any more",
    async (tested) => {
      const names = ["over", "over, too", "now"];

      const read = () =>
        tested.run(({ pace }) =>
          askInTurn(names, async (name) => (await pace.read(name)).free),
        );

      await tested.run(async ({ pace }) => {
        await pace.write({ name: "over", free: 4000, person: 'user:"bob"' });
        await pace.write({ name: "over, too", free: 4000, person: null });
        await pace.write({ name: "now", free: 6000, person: null });
      });

      expectSame("no more than one", await cleanUp(tested, { max: 1 }), {
        messages: 0,
        keys: 0,
        paces: 1,
        batches: 0,
      });
      expectSame("the other one", await cleanUp(tested), {
        messages: 0,
        keys: 0,
        paces: 1,
        batches: 0,
      });
      expectSame("what is left", await read(), [0, 0, 6000]);
    },
  );

  register("a batch that nobody wrote for long is deleted", async (tested) => {
    const { run } = tested;
    const ids = ["old", "older", "young", "held"];

    const lifecycle = {
      state: "answered",
      answers: [],
    } satisfies BatchLifecycle;

    await run(async ({ batches }) => {
      await batches.write(toBatch("old", { changed: 4999, lifecycle }));
      await batches.write(toBatch("older", { changed: 1000, lifecycle }));
      await batches.write(toBatch("young", { changed: 5000, lifecycle }));
    });

    const read = () =>
      run(async ({ batches }) => {
        const found = await askInTurn(ids, (id) => batches.read(id));

        return found.map((batch) => batch?.id ?? null);
      });

    const none = { messages: 0, keys: 0, paces: 0 };

    const recent = { messages: 0, keys: 5000 };
    const old = { messages: 5000, keys: 0 };

    expectSame("a key can be older", await cleanUp(tested, recent), {
      ...none,
      batches: 0,
    });
    expectSame("one at a time", await cleanUp(tested, { ...old, max: 1 }), {
      ...none,
      batches: 1,
    });
    expectSame("the other one", await cleanUp(tested, old), {
      ...none,
      batches: 1,
    });
    expectSame("what is left", await read(), [null, null, "young", null]);

    const held = toBatch("held", { changed: 1000, lifecycle });

    await run(({ batches }) => batches.write(held));

    const { second } = await compete(
      tested,
      ({ batches }) => batches.write(held),
      (transaction) =>
        transaction.cleanUp({ now, messages: 5000, keys: 0, max: 9 }),
    );

    expectSame("nobody waits for it", second, { ...none, batches: 0 });
  });

  register(
    "a batch that was never sealed stays as long as a key, because its server may only sleep",
    async (tested) => {
      const { run } = tested;

      await run(async ({ batches }) => {
        await batches.write(toBatch("open", { changed: 1000 }));
        await batches.write(
          toBatch("void", { changed: 1000, lifecycle: { state: "void" } }),
        );
      });

      const none = { messages: 0, keys: 0, paces: 0, batches: 0 };

      expectSame(
        "older than the history",
        await cleanUp(tested, { messages: 5000, keys: 1000 }),
        none,
      );
      expectSame(
        "older than a key",
        await cleanUp(tested, { messages: 5000, keys: 1001 }),
        { ...none, batches: 2 },
      );
    },
  );

  register(
    "a batch stays as long as somebody waits for it, however old it is",
    async (tested) => {
      const { run } = tested;

      const states: { [id: string]: Lifecycle } = {
        sent: {
          state: "sending",
          lease: { id: "lease", until: 2000 },
          request: { ...request, batch: "sent" },
          doubt: null,
        },
        unknown: {
          state: "doubtful",
          request: { ...request, batch: "unknown" },
          doubt: "crashed",
        },
        alone: { state: "doubtful", request, doubt: "crashed" },
      };

      const ids = Object.keys(states);

      await run(async ({ batches, deliveries }) => {
        for (const [id, lifecycle] of Object.entries(states)) {
          await batches.write(
            toBatch(id, {
              changed: 1000,
              lifecycle: { state: "answered", answers: [] },
            }),
          );
          await deliveries.write(
            toDelivery(id, { messages: [toMember(id)], lifecycle }),
          );
        }
      });

      expectSame("nobody waits for one of them", await cleanUp(tested), {
        messages: 0,
        keys: 0,
        paces: 0,
        batches: 1,
      });

      const left = await run(async ({ batches }) =>
        askInTurn(ids, (id) => batches.read(id)),
      );

      expectSame(
        "the others are there",
        left.map((batch) => batch?.id ?? null),
        ["sent", "unknown", null],
      );
    },
  );
};
