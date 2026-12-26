import { expectSame } from "src/testing/store/expectSame";
import { leave } from "src/testing/store/leave";
import type { Register } from "src/testing/store/Register";
import { request } from "src/testing/store/request";
import type { Tested } from "src/testing/store/Tested";
import { toDelivery } from "src/testing/store/toDelivery";
import type { Kind } from "src/types/Kind";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoreTransaction } from "src/types/StoreTransaction";

const name = "chat.newMessage";
const push = { channel: "push", names: [name] };
const EVERY: Kind[] = ["urgent", "activity", "news"];

const toKind = (id: string, kind: Kind, due: number) =>
  toDelivery(id, { notification: { name, kind }, due });

/** It left, and its provider can be asked from this moment on. */
const toAsk = (
  id: string,
  asks: number | null,
  parts: Partial<StoredDelivery> = {},
) => {
  const { lifecycle } = leave(1, `receipt of ${id}`);

  return toDelivery(id, { ...parts, lifecycle: { ...lifecycle, asks } });
};

const writeAll = async ({ run }: Tested, written: StoredDelivery[]) =>
  run(async ({ deliveries }) => {
    for (const delivery of written) {
      await deliveries.write(delivery);
    }
  });

/** Takes one after the other until there is none, as a worker does. */
const takeAll = async (
  { run }: Tested,
  take: (
    deliveries: StoreTransaction["deliveries"],
  ) => Promise<StoredDelivery | null>,
) => {
  const taken: string[] = [];

  for (;;) {
    const id = await run(async ({ deliveries }) => {
      const found = await take(deliveries);

      if (found === null) {
        return null;
      }

      await deliveries.remove(found.id);

      return found.id;
    });

    if (id === null) {
      return taken;
    }

    taken.push(id);
  }
};

export const registerQueue = (register: Register) => {
  register(
    "what is urgent goes first and news last, and then what waits the longest",
    async (tested) => {
      await writeAll(tested, [
        toKind("news", "news", 1),
        toKind("late", "activity", 3),
        toKind("early", "activity", 2),
        toKind("urgent", "urgent", 4),
        toKind("tomorrow", "urgent", 5001),
        toKind("now", "news", 5000),
      ]);

      expectSame(
        "the order",
        await takeAll(tested, (deliveries) =>
          deliveries.due({ known: push, kinds: EVERY, now: 5000 }),
        ),
        ["urgent", "early", "late", "news", "now"],
      );
    },
  );

  register("only what was asked for is due", async (tested) => {
    await writeAll(tested, [
      toKind("news", "news", 1),
      toDelivery("email", { channel: "email" }),
      toDelivery("other", { notification: { name: "other", kind: "urgent" } }),
      toDelivery("claimed", {
        lifecycle: { state: "claimed", lease: { id: "", until: 1 } },
      }),
      toDelivery("sending", {
        lifecycle: {
          state: "sending",
          lease: { id: "", until: 1 },
          request,
          doubt: null,
        },
      }),
      toDelivery("done", {
        ...leave(1),
      }),
      toDelivery("doubtful", {
        lifecycle: { state: "doubtful", request, doubt: "timeout" },
      }),
      toDelivery("waits"),
    ]);

    expectSame(
      "what waits, and what waits to be asked again",
      (
        await takeAll(tested, (deliveries) =>
          deliveries.due({
            known: push,
            kinds: ["urgent", "activity"],
            now: 5000,
          }),
        )
      ).sort(),
      ["doubtful", "waits"],
    );
  });

  register("two workers never take the same", async ({ run, createGate }) => {
    const names = Array.from({ length: 6 }, (_, index) => `${index}`);

    await run(async ({ deliveries }) => {
      for (const id of names) {
        await deliveries.write(toDelivery(id));
      }
    });

    const everybody = createGate();
    let waiting = 0;

    const taken = await Promise.all(
      names.map(() =>
        run(async ({ deliveries }) => {
          const found = await deliveries.due({
            known: push,
            kinds: EVERY,
            now: 5000,
          });

          waiting += 1;

          if (waiting === names.length) {
            everybody.open();
          }

          // Nobody commits before all of them have one.
          await everybody.opened;

          if (found !== null) {
            await deliveries.remove(found.id);
          }

          return found?.id ?? "nothing";
        }),
      ),
    );

    expectSame("each one once", taken.sort(), names);
  });

  register("what nobody knows any more is found", async (tested) => {
    await writeAll(tested, [
      toDelivery("known"),
      toDelivery("name", { notification: { name: "gone", kind: "news" } }),
      toDelivery("channel", { channel: "pigeon", due: 5000 }),
      toDelivery("later", { channel: "pigeon", due: 5001 }),
      toDelivery("doubtful", {
        channel: "pigeon",
        lifecycle: { state: "doubtful", request, doubt: "timeout" },
      }),
      toDelivery("done", {
        channel: "pigeon",
        ...leave(1),
      }),
    ]);

    expectSame(
      "the name and the channel, also after a doubt",
      (
        await takeAll(tested, (deliveries) =>
          deliveries.unknown({ known: [push], before: 5000 }),
        )
      ).sort(),
      ["channel", "doubtful", "name"],
    );
  });

  register(
    "what nobody here knows is left alone while others of its kind are leaving",
    async (tested) => {
      const toLeft = (id: string, name: string, left: number) =>
        toDelivery(id, {
          channel: "pigeon",
          notification: { name, kind: "news" },
          ...leave(left),
        });

      const toWaiting = (id: string, name: string) =>
        toDelivery(id, {
          channel: "pigeon",
          notification: { name, kind: "news" },
        });

      await writeAll(tested, [
        toWaiting("busy", "a.busy"),
        toLeft("since then", "a.busy", 5001),
        toWaiting("gone", "a.gone"),
        toLeft("long ago", "a.gone", 5000),
      ]);

      expectSame(
        "only the one that nobody sends any more",
        await takeAll(tested, (deliveries) =>
          deliveries.unknown({ known: [push], before: 5000 }),
        ),
        ["gone"],
      );
    },
  );

  register("what a dead worker had is found", async (tested) => {
    const toClaimed = (id: string, until: number) =>
      toDelivery(id, { lifecycle: { state: "claimed", lease: { id, until } } });

    await writeAll(tested, [
      toDelivery("waits"),
      toClaimed("dead", 5000),
      toClaimed("alive", 5001),
      toDelivery("sending", {
        lifecycle: {
          state: "sending",
          lease: { id: "", until: 1 },
          request,
          doubt: null,
        },
      }),
    ]);

    expectSame(
      "both states, and only after the lease",
      (
        await takeAll(tested, (deliveries) =>
          deliveries.abandoned({ now: 5000 }),
        )
      ).sort(),
      ["dead", "sending"],
    );
  });

  register("a worker knows when it is needed again", async (tested) => {
    const look = () =>
      tested.run(({ deliveries }) =>
        deliveries.next({
          known: [push, { channel: "email", names: [name] }],
        }),
      );

    expectSame("nothing waits", await look(), {
      known: [],
      unknown: null,
      lease: null,
      asks: [],
    });

    await writeAll(tested, [
      toDelivery("late", { due: 9000 }),
      toDelivery("early", { due: 8000 }),
      toDelivery("gone", { channel: "pigeon", due: 7000 }),
      toDelivery("claimed", {
        due: 1,
        lifecycle: { state: "claimed", lease: { id: "", until: 6000 } },
      }),
      toDelivery("done", {
        due: 1,
        ...leave(1),
      }),
      toAsk("later", 9500),
      toAsk("sooner", 9400),
      toAsk("somebody else's", 1, { channel: "pigeon" }),
    ]);

    expectSame("the earliest of each", await look(), {
      known: [{ channel: "push", due: 8000 }],
      unknown: 7000,
      lease: 6000,
      asks: [{ channel: "push", due: 9400 }],
    });

    await writeAll(tested, [
      toDelivery("doubtful", {
        due: 7500,
        lifecycle: { state: "doubtful", request, doubt: "timeout" },
      }),
      toDelivery("email", { channel: "email", due: 6500 }),
      toDelivery("no name", {
        due: 5500,
        notification: { name: "gone", kind: "news" },
      }),
      toDelivery("sending", {
        due: 1,
        lifecycle: {
          state: "sending",
          lease: { id: "", until: 5000 },
          request,
          doubt: null,
        },
      }),
    ]);

    const { known, ...others } = await look();

    const toDue = (wanted: string) =>
      known.find(({ channel }) => channel === wanted)?.due;

    expectSame(
      "a doubt waits too, and every channel has its own time",
      [toDue("push"), toDue("email")],
      [7500, 6500],
    );
    expectSame("a name that nobody knows, and what is being sent", others, {
      unknown: 5500,
      lease: 5000,
      asks: [{ channel: "push", due: 9400 }],
    });
  });

  register(
    "whose provider can be asked now, the earliest first",
    async (tested) => {
      await writeAll(tested, [
        toDelivery("waits", { due: 1 }),
        toDelivery("nobody asks", leave(1, "receipt")),
        toAsk("third", 3000),
        toAsk("first", 1000),
        toAsk("second", 2000),
        toAsk("too early", 5001),
        toAsk("another channel", 1000, { channel: "email" }),
      ]);

      const find = async (max: number) => {
        const found = await tested.run(({ deliveries }) =>
          deliveries.unconfirmed({ channel: "push", now: 5000, max }),
        );

        return found.map(({ id }) => id);
      };

      expectSame("all of them", await find(10), ["first", "second", "third"]);
      expectSame("no more than two", await find(2), ["first", "second"]);

      await writeAll(tested, [toAsk("first", null)]);

      expectSame("without the one that is over", await find(10), [
        "second",
        "third",
      ]);
    },
  );
};
