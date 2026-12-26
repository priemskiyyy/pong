import { expectSame } from "src/testing/store/expectSame";
import { isWaiting } from "src/testing/store/isWaiting";
import { leave } from "src/testing/store/leave";
import type { Register } from "src/testing/store/Register";
import { request } from "src/testing/store/request";
import { toDelivery } from "src/testing/store/toDelivery";
import { toMember } from "src/testing/store/toMember";
import type { StoredDelivery } from "src/types/StoredDelivery";

const bob = 'user:"bob"';
const ann = 'user:"ann"';
const name = "chat.newMessage";

const toIds = (deliveries: StoredDelivery[]) => deliveries.map(({ id }) => id);

export const registerDeliveries = (register: Register) => {
  register(
    "a delivery comes back exactly as it was written, in every state",
    async ({ run }) => {
      const lease = { id: "lease", until: 2000 };

      const written = [
        toDelivery("a", {
          group: "group",
          unless: "email",
          due: 1000.5,
          waits: { for: "channel" },
        }),
        toDelivery("b", {
          lifecycle: { state: "claimed", lease },
          waits: { for: "line", line: "post 1", place: 7 },
        }),
        toDelivery("c", {
          lifecycle: { state: "sending", lease, request, doubt: "timeout" },
        }),
        toDelivery("d", {
          lifecycle: { state: "doubtful", request, doubt: "crashed" },
          tries: 3,
        }),
        toDelivery("e", {
          lifecycle: {
            state: "done",
            left: 3000,
            receipts: [
              { id: null, address: "one", said: null },
              {
                id: "ü",
                address: "two",
                said: "address-gone",
              },
            ],
            asks: 4000.5,
          },
          copy: { title: "ü", text: "", link: "/" },
          messages: [
            toMember("2", { expires: 1, threw: 2, stopped: "seen" }),
            toMember("1", { expires: 2, stopped: "cancelled" }),
          ],
        }),
      ];

      await run(async ({ deliveries }) => {
        for (const delivery of written) {
          await deliveries.write(delivery);
        }
      });

      expectSame(
        "the same deliveries",
        await run(({ deliveries }) =>
          deliveries.lock(["a", "b", "c", "d", "e", "nobody"]),
        ),
        written,
      );
    },
  );

  register("writing again takes its place", async ({ run }) => {
    const fresh = toDelivery("one", {
      due: 7,
      messages: [toMember("other")],
    });

    await run(({ deliveries }) => deliveries.write(toDelivery("one")));
    await run(({ deliveries }) => deliveries.write(fresh));

    const { all, old } = await run(async ({ deliveries }) => ({
      all: await deliveries.withMessages(["other"]),
      old: await deliveries.withMessages(["message of one"]),
    }));

    expectSame("the new one", all, [fresh]);
    expectSame("and nothing of the old one", old, []);
    await run(({ deliveries }) => deliveries.remove("one"));
    expectSame(
      "removed",
      await run(({ deliveries }) => deliveries.lock(["one"])),
      [],
    );
  });

  register(
    "a delivery that somebody locked waits for the end of the transaction",
    async ({ run, createGate }) => {
      const locked = createGate();
      const finished = createGate();

      await run(({ deliveries }) => deliveries.write(toDelivery("one")));

      const first = run(async ({ deliveries }) => {
        await deliveries.lock(["one"]);
        locked.open();
        await finished.opened;
        await deliveries.write(toDelivery("one", { due: 7 }));
      });

      await locked.opened;

      const second = run(({ deliveries }) => deliveries.lock(["one"]));

      expectSame("the second one waits", await isWaiting(second), true);
      finished.open();
      await first;
      expectSame("and sees what the first one did", (await second)[0]?.due, 7);
    },
  );

  register(
    "whoever only tries to lock a delivery never waits for it",
    async ({ run, createGate }) => {
      const locked = createGate();
      const finished = createGate();

      await run(async ({ deliveries }) => {
        await deliveries.write(toDelivery("locked"));
        await deliveries.write(toDelivery("free"));
      });

      const first = run(async ({ deliveries }) => {
        await deliveries.lock(["locked"]);
        locked.open();
        await finished.opened;
      });

      await locked.opened;

      const found = await run(({ deliveries }) =>
        deliveries.tryLock(["locked", "free", "unknown"]),
      );

      finished.open();
      await first;
      expectSame("it gets the others", toIds(found), ["free"]);

      const second = await run(async ({ deliveries }) => {
        const mine = await deliveries.tryLock(["free"]);
        const again = await deliveries.tryLock(["free"]);

        return [...mine, ...again];
      });

      expectSame("its own is no obstacle", toIds(second), ["free", "free"]);
    },
  );

  register(
    "found by its messages, in the order of inserting",
    async ({ run }) => {
      const toMembers = (...ids: string[]) => ids.map((id) => toMember(id));

      await run(async ({ deliveries }) => {
        await deliveries.write(
          toDelivery("c", { messages: toMembers("1", "2") }),
        );
        await deliveries.write(toDelivery("a", { messages: toMembers("2") }));
        await deliveries.write(toDelivery("b", { messages: toMembers("3") }));
      });

      const find = (...ids: string[]) =>
        run(async ({ deliveries }) =>
          toIds(await deliveries.withMessages(ids)),
        );

      expectSame("one message, two channels", await find("2"), ["c", "a"]);
      expectSame("each only once", await find("1", "2"), ["c", "a"]);
      expectSame("nothing", await find("4"), []);
    },
  );

  register(
    "a group is what is not done, or left a short time ago",
    async ({ run }) => {
      const group = "group";

      await run(async ({ deliveries }) => {
        await deliveries.write(toDelivery("waits", { group }));
        await deliveries.write(toDelivery("left", { group, ...leave(5000) }));
        await deliveries.write(
          toDelivery("sending", {
            group,
            lifecycle: {
              state: "sending",
              lease: { id: "lease", until: 2000 },
              request,
              doubt: null,
            },
          }),
        );
        await deliveries.write(
          toDelivery("doubtful", {
            group,
            lifecycle: { state: "doubtful", request, doubt: "timeout" },
          }),
        );
        await deliveries.write(toDelivery("before", { group, ...leave(4000) }));
        await deliveries.write(toDelivery("never", { group, ...leave(null) }));
        await deliveries.write(toDelivery("alone"));
        await deliveries.write(toDelivery("ann", { group, person: ann }));
        await deliveries.write(
          toDelivery("email", { group, channel: "email" }),
        );
        await deliveries.write(
          toDelivery("old", {
            group,
            notification: { name: "old", kind: "activity" },
          }),
        );
        await deliveries.write(
          toDelivery("other", {
            group,
            notification: { name: "other", kind: "activity" },
          }),
        );
      });

      const found = await run(({ deliveries }) =>
        deliveries.inGroup({
          names: [name, "old"],
          person: bob,
          channel: "push",
          group,
          after: 4000,
        }),
      );

      expectSame("the group", toIds(found).sort(), [
        "doubtful",
        "left",
        "old",
        "sending",
        "waits",
      ]);
    },
  );

  register("found by the ids that a provider gave it", async ({ run }) => {
    await run(async ({ deliveries }) => {
      await deliveries.write(toDelivery("one", leave(1, "receipt", "second")));
      await deliveries.write(
        toDelivery("two", { channel: "email", ...leave(1, "receipt") }),
      );
    });

    const find = (channel: string, receipt: string) =>
      run(async ({ deliveries }) => {
        const found = await deliveries.withReceipt({ channel, receipt });

        return found?.id ?? null;
      });

    expectSame("push", await find("push", "receipt"), "one");
    expectSame("another address", await find("push", "second"), "one");
    expectSame("email", await find("email", "receipt"), "two");
    expectSame("nobody", await find("push", "other"), null);
    expectSame("a part of an id", await find("push", "receip"), null);
    expectSame("an address", await find("push", "hash of receipt"), null);
  });

  register(
    "a provider may give any id, also a very long one",
    async ({ run }) => {
      // Numbers that repeat nothing, or a database could make it short.
      const long = Array.from({ length: 4000 }, (_, index) =>
        Math.floor(((Math.sin(index) * 1e4) % 18) + 18).toString(36),
      ).join("");

      const receipts = [long, `${long}.`, "zero \0 byte"];

      await run(async ({ deliveries }) => {
        for (const [index, receipt] of receipts.entries()) {
          await deliveries.write(toDelivery(`${index}`, leave(1, receipt)));
        }
      });

      for (const [index, receipt] of receipts.entries()) {
        const found = await run(({ deliveries }) =>
          deliveries.withReceipt({ channel: "push", receipt }),
        );

        expectSame("the one that has it", found?.id, `${index}`);
      }
    },
  );

  register(
    "a text that no database can keep is found nowhere, and is no error",
    async ({ run }) => {
      const text = "\0";

      const found = await run(async (transaction) => ({
        token: await transaction.tokens.read(text),
        receipt: await transaction.deliveries.withReceipt({
          channel: "push",
          receipt: text,
        }),
        deliveries: await transaction.deliveries.lock([text]),
        inbox: await transaction.deliveries.inbox({
          person: "bob",
          before: text,
          max: 9,
        }),
      }));

      expectSame("nothing", found, {
        token: null,
        receipt: null,
        deliveries: [],
        inbox: { items: [], unseen: 0 },
      });
    },
  );

  register(
    "how many left for somebody, with those that are leaving right now",
    async ({ run }) => {
      const lease = { id: "lease", until: 2000 };

      await run(async ({ deliveries }) => {
        await deliveries.write(toDelivery("waits"));
        await deliveries.write(
          toDelivery("claimed", { lifecycle: { state: "claimed", lease } }),
        );
        await deliveries.write(
          toDelivery("leaves", {
            lifecycle: { state: "sending", lease, request, doubt: null },
          }),
        );
        await deliveries.write(
          toDelivery("doubtful", {
            lifecycle: { state: "doubtful", request, doubt: "timeout" },
          }),
        );
        await deliveries.write(toDelivery("left", leave(5000)));
        await deliveries.write(toDelivery("before", leave(4000)));
        await deliveries.write(toDelivery("never", leave(null)));
        await deliveries.write(
          toDelivery("email", { channel: "email", ...leave(5000) }),
        );
        await deliveries.write(
          toDelivery("ann", { person: ann, ...leave(5000) }),
        );
      });

      expectSame(
        "two on their way, and one that left",
        await run(({ deliveries }) =>
          deliveries.count({ person: bob, channel: "push", after: 4000 }),
        ),
        3,
      );
    },
  );
};
