import { expectSame } from "src/testing/store/expectSame";
import { leave } from "src/testing/store/leave";
import type { Register } from "src/testing/store/Register";
import { request } from "src/testing/store/request";
import { toDelivery } from "src/testing/store/toDelivery";
import type { StoredDelivery } from "src/types/StoredDelivery";

const lease = { id: "lease", until: 9000 };

const stand = (
  id: string,
  place: number,
  change: Partial<StoredDelivery> = {},
) =>
  toDelivery(id, { waits: { for: "line", line: "post 1", place }, ...change });

/** What a store has to know about those that wait for one address. */
export const registerLines = (register: Register) => {
  register("a line has places", async ({ run }) => {
    const look = (before: number | null) =>
      run(({ deliveries }) => deliveries.inLine({ line: "post 1", before }));

    expectSame("nobody is there", await look(null), {
      first: null,
      last: null,
      ahead: 0,
    });

    await run(async ({ deliveries }) => {
      await deliveries.write(toDelivery("elsewhere"));
      await deliveries.write(
        stand("other", 9, { waits: { for: "line", line: "post 2", place: 9 } }),
      );
      await deliveries.write(
        stand("sending", 8, {
          lifecycle: { state: "sending", lease, request, doubt: null },
        }),
      );
      await deliveries.write(stand("done", 7, leave(1000)));
      await deliveries.write(
        stand("prepared", 5, { lifecycle: { state: "claimed", lease } }),
      );
      await deliveries.write(stand("third", 10));
      await deliveries.write(stand("first", 3));
    });

    const ends = { first: "first", last: 10 };

    expectSame("all of them", await look(null), { ...ends, ahead: 3 });
    expectSame("before one", await look(10), { ...ends, ahead: 2 });
    expectSame("before the first", await look(3), { ...ends, ahead: 0 });
  });
};
