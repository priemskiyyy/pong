import { expectSame } from "src/testing/store/expectSame";
import { isWaiting } from "src/testing/store/isWaiting";
import { leave } from "src/testing/store/leave";
import type { Register } from "src/testing/store/Register";
import { toDelivery } from "src/testing/store/toDelivery";
import { toMember } from "src/testing/store/toMember";
import { toMessage } from "src/testing/store/toMessage";
import type { StoredMessage } from "src/types/StoredMessage";
import type { StoreTransaction } from "src/types/StoreTransaction";

const bob = 'user:"bob"';
const ann = 'user:"ann"';
const name = "chat.newMessage";

const toIds = (messages: StoredMessage[]) => messages.map(({ id }) => id);

export const registerMessages = (register: Register) => {
  register(
    "a message comes back exactly as it was written",
    async ({ run }) => {
      const message = toMessage("one", {
        data: {
          text: 'ü "\\ \u{1F642}',
          deep: { list: [1, null, { yes: true }] },
        },
        group: "group",
        seen: 5,
        trace: "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01",
      });

      await run((transaction) => transaction.messages.insert(message));

      expectSame(
        "the same message",
        await run((transaction) => transaction.messages.read(["one"])),
        [message],
      );
    },
  );

  register(
    "a zero byte and half an emoji lose nothing but themselves",
    async ({ run }) => {
      const data = { text: "before \0 between \ud83d after", more: "\\ud83d" };

      await run(({ messages }) =>
        messages.insert(toMessage("broken", { data })),
      );

      const [read] = await run(({ messages }) => messages.read(["broken"]));
      const text = `${read?.data?.["text"]}`;

      expectSame(
        "the text around them",
        [text.slice(0, 7), text.slice(8, 17), text.slice(18)],
        ["before ", " between ", " after"],
      );
      expectSame("what only looks like it", read?.data?.["more"], data.more);
      expectSame(
        "found by the same text",
        toIds(
          await run(({ messages }) =>
            messages.find({ names: null, person: null, data }),
          ),
        ),
        ["broken"],
      );
    },
  );

  register("messages come back in the order of inserting", async ({ run }) => {
    await run(async ({ messages }) => {
      await messages.insert(toMessage("b"));
      await messages.insert(toMessage("a"));
    });
    await run(({ messages }) => messages.insert(toMessage("c")));

    const read = await run(({ messages }) =>
      messages.read(["a", "nobody", "c", "b", "a"]),
    );

    expectSame("the order", toIds(read), ["b", "a", "c"]);
  });

  register("a change touches only the fields it names", async ({ run }) => {
    await run(async ({ messages }) => {
      await messages.insert(toMessage("one"));
      await messages.insert(toMessage("two"));
      await messages.change("one", { seen: 7 });
      await messages.change("one", { key: null, data: { n: 2 } });
      await messages.change("one", { trace: "newer" });
      await messages.change("nobody", { seen: 7 });
    });

    expectSame(
      "one changed, two did not",
      await run(({ messages }) => messages.read(["one", "two"])),
      [
        toMessage("one", {
          seen: 7,
          key: null,
          data: { n: 2 },
          trace: "newer",
        }),
        toMessage("two"),
      ],
    );
  });

  register(
    "a key belongs to one person, and to a notification under all its names",
    async ({ run }) => {
      await run(async ({ messages }) => {
        await messages.insert(toMessage("bob", { key: "key", name: "old" }));
        await messages.insert(
          toMessage("ann", { key: "key", name: "old", person: ann }),
        );
        await messages.insert(
          toMessage("other", { key: "other", name: "old" }),
        );
      });

      const find = (names: string[], person: string, key: string) =>
        run(async ({ messages }) => {
          const found = await messages.withKey({ names, person, key });

          return found?.id ?? null;
        });

      expectSame("Bob", await find(["new", "old"], bob, "key"), "bob");
      expectSame("Ann", await find(["old"], ann, "key"), "ann");
      expectSame("another name", await find(["new"], bob, "key"), null);
      expectSame("another key", await find(["old"], bob, "nothing"), null);
    },
  );

  register("nobody finds a key that was given up", async ({ run }) => {
    await run(async ({ messages }) => {
      await messages.insert(toMessage("one", { key: "key" }));
      await messages.change("one", { key: null });
      await messages.insert(toMessage("two", { key: "key" }));
    });

    const found = await run(({ messages }) =>
      messages.withKey({ names: [name], person: bob, key: "key" }),
    );

    expectSame("the second one", found?.id, "two");
  });

  register(
    "whoever finds a key keeps the message until the transaction ends",
    async ({ run, createGate }) => {
      const found = createGate();
      const finished = createGate();

      await run(({ messages }) =>
        messages.insert(toMessage("one", { key: "key" })),
      );

      const finding = run(async ({ messages }) => {
        const before = await messages.withKey({
          names: [name],
          person: bob,
          key: "key",
        });

        found.open();
        await finished.opened;

        const [after] = await messages.read(["one"]);

        return [before?.seen, after?.seen];
      });

      await found.opened;

      const changing = run(({ messages }) =>
        messages.change("one", { seen: 7 }),
      );

      expectSame("the change waits", await isWaiting(changing), true);
      finished.open();
      expectSame("nothing changed meanwhile", await finding, [null, null]);
      await changing;
    },
  );

  register(
    "messages are found by their data, field by field",
    async ({ run }) => {
      await run(async ({ messages }) => {
        await messages.insert(
          toMessage("one", { data: { room: { id: "a" }, n: 1 } }),
        );
        await messages.insert(
          toMessage("two", { data: { room: { id: "a" }, n: 2 } }),
        );
        await messages.insert(
          toMessage("three", { data: { room: { id: "a", more: 1 }, n: 1 } }),
        );
        await messages.insert(
          toMessage("four", { data: { room: { id: "a" }, n: 1 }, person: ann }),
        );
        await messages.insert(
          toMessage("five", {
            data: { room: { id: "a" }, n: 1 },
            name: "other",
          }),
        );
      });

      const find = (which: Partial<Parameters<typeof findAll>[0]>) =>
        findAll({ names: [name], person: bob, data: {}, ...which });

      const findAll = (
        which: Parameters<StoreTransaction["messages"]["find"]>[0],
      ) => run(async ({ messages }) => toIds(await messages.find(which)));

      expectSame("without data: all of them", await find({}), [
        "one",
        "two",
        "three",
      ]);
      expectSame(
        "exactly this room, and not one that has more",
        await find({ data: { room: { id: "a" } } }),
        ["one", "two"],
      );
      expectSame(
        "all fields count",
        await find({ data: { n: 1, room: { id: "a" } } }),
        ["one"],
      );
      expectSame(
        "a field that nobody has",
        await find({ data: { x: null } }),
        [],
      );
      expectSame("everybody", await find({ person: null, data: { n: 1 } }), [
        "one",
        "three",
        "four",
      ]);
      expectSame("every name", await find({ names: null, data: { n: 1 } }), [
        "one",
        "three",
        "five",
      ]);
    },
  );

  register(
    "a message is finished when it was seen and all of its deliveries left",
    async ({ run }) => {
      const seen = { seen: 5 };

      await run(async ({ messages, deliveries }) => {
        await messages.insert(toMessage("finished", seen));
        await messages.insert(toMessage("alone", seen));
        await messages.insert(toMessage("waits", seen));
        await messages.insert(toMessage("skipped", seen));
        await messages.insert(toMessage("unseen"));
        await messages.insert(toMessage("other data", { data: { n: 2 } }));
        await messages.insert(toMessage("other name", { name: "a.b" }));
        await messages.insert(toMessage("ann", { person: ann }));

        for (const [id, left] of [
          ["finished", 1],
          ["waits", 1],
          ["skipped", null],
          ["unseen", 1],
        ] satisfies [string, number | null][]) {
          await deliveries.write(
            toDelivery(id, { ...leave(left), messages: [toMember(id)] }),
          );
        }

        await deliveries.write(
          toDelivery("other", {
            channel: "email",
            messages: [toMember("waits")],
          }),
        );
      });

      const find = (which: { names: string[] | null; person: string | null }) =>
        run(async ({ messages }) =>
          toIds(await messages.unfinished({ ...which, data: { n: 1 } })),
        );

      expectSame("of Bob", await find({ names: [name], person: bob }), [
        "waits",
        "skipped",
        "unseen",
      ]);
      expectSame("of everybody", await find({ names: null, person: null }), [
        "waits",
        "skipped",
        "unseen",
        "other name",
        "ann",
      ]);
    },
  );

  register("messages are counted from a moment on", async ({ run }) => {
    await run(async ({ messages }) => {
      await messages.insert(toMessage("one", { sent: 1000 }));
      await messages.insert(toMessage("two", { sent: 2000 }));
      await messages.insert(toMessage("old", { sent: 3000, name: "old" }));
      await messages.insert(toMessage("ann", { sent: 3000, person: ann }));
    });

    const count = (names: string[], after: number) =>
      run(({ messages }) => messages.count({ names, person: bob, after }));

    expectSame(
      "the moment itself does not count",
      await count([name], 1000),
      1,
    );
    expectSame("all names", await count([name, "old"], 999), 3);
    expectSame("too late", await count([name], 2000), 0);
  });
};
