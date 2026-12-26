import { expectSame } from "src/testing/store/expectSame";
import { isWaiting } from "src/testing/store/isWaiting";
import { leave } from "src/testing/store/leave";
import type { Register } from "src/testing/store/Register";
import { request } from "src/testing/store/request";
import { toDelivery } from "src/testing/store/toDelivery";
import { toEntry } from "src/testing/store/toEntry";
import { toMember } from "src/testing/store/toMember";
import { toMessage } from "src/testing/store/toMessage";
import type { Lifecycle } from "src/types/internal/Lifecycle";
import type { StoreTransaction } from "src/types/StoreTransaction";

const bob = 'user:"bob"';
const ann = 'user:"ann"';
const copy = { title: "", text: "", link: "/" };

const toShown = (id: string, left: number | null, messages: string[] = [id]) =>
  toDelivery(id, {
    channel: "inbox",
    copy,
    ...leave(left),
    messages: messages.map((message) => toMember(message)),
  });

export const registerPeople = (register: Register) => {
  register("an inbox shows the newest first, page by page", async ({ run }) => {
    await run(async ({ messages, deliveries }) => {
      for (const id of ["a", "b", "c", "d", "e"]) {
        await messages.insert(toMessage(id, { seen: id === "a" ? 7 : null }));
      }

      await deliveries.write(toShown("a", 1));
      await deliveries.write(toShown("c", 3));
      await deliveries.write(toShown("b", 2));
      // At the same moment, the one that was written later is the newer one.
      await deliveries.write(toShown("d", 3));
      await deliveries.write(toShown("never left", null, ["e"]));
      await deliveries.write({ ...toShown("no copy", 9, ["e"]), copy: null });
      await deliveries.write({ ...toShown("ann", 9, ["e"]), person: ann });
    });

    const read = (before: string | null, max: number) =>
      run(async ({ deliveries }) => {
        const page = await deliveries.inbox({ person: bob, before, max });

        return {
          items: page.items.map(({ delivery, seen }) => [delivery.id, seen]),
          unseen: page.unseen,
        };
      });

    expectSame("the first page", await read(null, 2), {
      items: [
        ["d", null],
        ["c", null],
      ],
      unseen: 3,
    });
    expectSame("the next page", await read("c", 9), {
      items: [
        ["b", null],
        ["a", 7],
      ],
      unseen: 3,
    });
    expectSame("after somebody unknown", await read("nobody", 9), {
      items: [],
      unseen: 3,
    });
  });

  register("a group is seen when all of it was seen", async ({ run }) => {
    await run(async ({ messages, deliveries }) => {
      await messages.insert(toMessage("1", { seen: 5 }));
      await messages.insert(toMessage("2", { seen: 7 }));
      await messages.insert(toMessage("3"));
      await deliveries.write(toShown("seen", 1, ["1", "2"]));
      await deliveries.write(toShown("half", 2, ["2", "3"]));
    });

    const { page, unseen } = await run(async ({ deliveries }) => ({
      page: await deliveries.inbox({ person: bob, before: null, max: 9 }),
      unseen: await deliveries.unseen({ person: bob, until: null }),
    }));

    expectSame(
      "seen when the last one was",
      page.items.map(({ seen }) => seen),
      [null, 7],
    );
    expectSame("only what is in the inbox and was not seen", unseen, ["3"]);
  });

  register("what came after the last look was not seen", async ({ run }) => {
    await run(async ({ messages, deliveries }) => {
      for (const id of ["1", "2", "3", "4", "5"]) {
        await messages.insert(toMessage(id));
      }

      await deliveries.write(toShown("first", 1, ["1"]));
      // At the same moment, the one that was written later is the newer one.
      await deliveries.write(toShown("second", 2, ["2"]));
      await deliveries.write(toShown("third", 2, ["3"]));
      await deliveries.write(toShown("last", 3, ["4"]));
      await deliveries.write({ ...toShown("ann", 9, ["5"]), person: ann });
    });

    const read = (until: string) =>
      run(({ deliveries }) => deliveries.unseen({ person: bob, until }));

    expectSame("until the second", await read("second"), ["1", "2"]);
    expectSame("until the last", await read("last"), ["1", "2", "3", "4"]);
    expectSame("until one of somebody else", await read("ann"), []);
    expectSame("until one that is gone", await read("nobody"), []);
  });

  register("the last word of a person counts", async ({ run }) => {
    const choice = { person: bob, name: "a.b", channel: "push" };

    await run(async ({ preferences }) => {
      await preferences.write({ ...choice, wanted: true });
      await preferences.write({ ...choice, wanted: false });
      await preferences.write({ ...choice, person: ann, wanted: true });
    });

    const read = await run(({ preferences }) => preferences.read(bob));

    expectSame("one choice", read, [
      { name: "a.b", channel: "push", wanted: false },
    ]);
  });

  register("a person keeps the same link to leave", async ({ run }) => {
    const link = { person: bob, name: "a.b", channel: "email" };

    const tokens = await run(async ({ tokens }) => [
      await tokens.take({ ...link, token: "first" }),
      await tokens.take({ ...link, token: "second" }),
      await tokens.take({ ...link, channel: "push", token: "third" }),
    ]);

    expectSame("one for each channel", tokens, ["first", "first", "third"]);

    const read = await run(({ tokens }) => tokens.read("first"));

    expectSame(
      "whose link it is",
      [read?.person, read?.name, read?.channel],
      [bob, "a.b", "email"],
    );
    expectSame(
      "nobody has this one",
      await run(({ tokens }) => tokens.read("second")),
      null,
    );
  });

  register(
    "whoever is forgotten leaves nothing, and takes nobody along",
    async ({ run }) => {
      const writePerson = async (
        transaction: StoreTransaction,
        id: string,
        person: string,
      ) => {
        const link = { person, name: "a.b", channel: "email" };

        await transaction.messages.insert(toMessage(id, { person }));
        await transaction.deliveries.write({ ...toShown(id, 1), person });
        await transaction.history.add([toEntry(id, 1)]);
        await transaction.preferences.write({ ...link, wanted: true });
        await transaction.tokens.take({ ...link, token: id });
        await transaction.pace.write({ name: id, free: 5, person });
      };

      const countPerson = (id: string, person: string) =>
        run(async (transaction) => [
          (await transaction.messages.read([id])).length,
          (await transaction.deliveries.lock([id])).length,
          (await transaction.history.read([id])).length,
          (await transaction.preferences.read(person)).length,
          (await transaction.tokens.read(id)) === null ? 0 : 1,
          (await transaction.pace.read(id)).free === 0 ? 0 : 1,
        ]);

      await run(async (transaction) => {
        await writePerson(transaction, "bob", bob);
        await writePerson(transaction, "ann", ann);
      });
      await run((transaction) => transaction.forget(bob));

      expectSame("Bob", await countPerson("bob", bob), [0, 0, 0, 0, 0, 0]);
      expectSame("Ann", await countPerson("ann", ann), [1, 1, 1, 1, 1, 1]);
    },
  );

  register("whoever is forgotten was in these batches", async ({ run }) => {
    const lifecycle = {
      state: "doubtful",
      request: { ...request, batch: "together" },
      doubt: "crashed",
    } satisfies Lifecycle;

    await run(async ({ deliveries }) => {
      for (const [id, change] of Object.entries({
        first: { person: bob, lifecycle },
        alone: { person: bob, lifecycle: { ...lifecycle, request } },
        waiting: { person: bob },
        ann: { person: ann, lifecycle },
      })) {
        await deliveries.write(toDelivery(id, change));
      }
    });

    expectSame("Bob", await run((transaction) => transaction.forget(bob)), [
      { delivery: "first", batch: "together" },
    ]);
    expectSame(
      "nothing is left",
      await run((transaction) => transaction.forget(bob)),
      [],
    );
  });

  register(
    "what somebody writes about a person while forget waits is forgotten too",
    async ({ run, createGate }) => {
      const link = { person: bob, name: "a.b", channel: "email" };
      const taken = createGate();
      const asked = createGate();

      await run(async (transaction) => {
        await transaction.messages.insert(toMessage("one", { person: bob }));
        await transaction.deliveries.write({
          ...toShown("one", 1),
          person: bob,
        });
      });

      const writing = run(async (transaction) => {
        await transaction.deliveries.lock(["one"]);
        taken.open();
        await asked.opened;
        await transaction.deliveries.write({
          ...toShown("two", 2),
          person: bob,
        });
        await transaction.history.add([toEntry("one", 1)]);
        await transaction.tokens.take({ ...link, token: "token" });
      });

      await taken.opened;

      const forgetting = run((transaction) => transaction.forget(bob));

      expectSame("forget waits", await isWaiting(forgetting), true);
      asked.open();
      await Promise.all([writing, forgetting]);

      const left = await run(async (transaction) => ({
        messages: await transaction.messages.read(["one"]),
        deliveries: await transaction.deliveries.lock(["one", "two"]),
        history: await transaction.history.read(["one"]),
        token: await transaction.tokens.read("token"),
      }));

      expectSame("what is left", left, {
        messages: [],
        deliveries: [],
        history: [],
        token: null,
      });
    },
  );

  register(
    "forget waits also for whoever took what was written while it waited",
    async ({ run, createGate }) => {
      const ids = Array.from({ length: 20 }, (_, index) => `old ${index}`);
      const taken = createGate();
      const asked = createGate();

      await run(async ({ deliveries }) => {
        for (const id of ids) {
          await deliveries.write({ ...toShown(id, 1), person: bob });
        }
      });

      const writing = run(async (transaction) => {
        await transaction.lock("a name");
        await transaction.deliveries.lock(ids.slice(0, 1));
        taken.open();
        await asked.opened;
        await transaction.deliveries.write({
          ...toShown("new", 2),
          person: bob,
        });
      });

      await taken.opened;

      const changing = run(async ({ lock, deliveries }) => {
        await lock("a name");

        const [found] = await deliveries.lock(["new"]);

        // Time enough for forget to look again.
        await isWaiting(new Promise(() => {}));

        if (found !== undefined) {
          await deliveries.write({ ...found, tries: 1 });
        }
      });

      const forgetting = run((transaction) => transaction.forget(bob));

      expectSame("forget waits", await isWaiting(forgetting), true);
      asked.open();
      await Promise.all([writing, changing, forgetting]);

      expectSame(
        "what is left",
        await run(({ deliveries }) => deliveries.lock([...ids, "new"])),
        [],
      );
    },
  );

  register(
    "a message that somebody changes while forget waits is not back afterwards",
    async ({ run, createGate }) => {
      const changed = createGate();
      const asked = createGate();

      await run(({ messages }) =>
        messages.insert(toMessage("one", { person: bob })),
      );

      const changing = run(async ({ messages }) => {
        await messages.change("one", { seen: 5 });
        changed.open();
        await asked.opened;
      });

      await changed.opened;

      const forgetting = run((transaction) => transaction.forget(bob));

      expectSame("forget waits", await isWaiting(forgetting), true);
      asked.open();
      await Promise.all([changing, forgetting]);

      expectSame(
        "what is left",
        await run(({ messages }) => messages.read(["one"])),
        [],
      );
    },
  );
};
