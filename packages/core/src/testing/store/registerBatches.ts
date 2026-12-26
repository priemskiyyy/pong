import { compete } from "src/testing/store/compete";
import { expectSame } from "src/testing/store/expectSame";
import type { Register } from "src/testing/store/Register";
import { toBatch } from "src/testing/store/toBatch";
import type { Receipt } from "src/types/internal/Receipt";
import type { SealedBatch } from "src/types/internal/SealedBatch";
import type { StoredBatch } from "src/types/StoredBatch";

const sealed: SealedBatch = {
  members: ["second", "first"],
  answers: [
    { delivery: "first", result: { status: "rejected", reason: "refused" } },
  ],
  began: 1000.5,
  expires: 9000,
  tries: 2,
};

const lease = { id: "lease", until: 4000 };

const receipts: Receipt[] = [
  { id: "at them", address: "a hash", said: null },
  { id: null, address: "another hash", said: null },
];

const LIFECYCLES: StoredBatch["lifecycle"][] = [
  { state: "open" },
  { state: "void" },
  { state: "sending", sealed, lease, doubt: null },
  { state: "sending", sealed, lease, doubt: "timeout" },
  { state: "doubtful", sealed, due: 5000.5, doubt: "crashed" },
  {
    state: "answered",
    answers: [
      { delivery: "1", result: { status: "submitted", receipts, asks: 1 } },
      {
        delivery: "2",
        result: { status: "submitted", receipts: [], asks: null },
      },
      { delivery: "3", result: { status: "rejected", reason: "refused" } },
      { delivery: "4", result: { status: "busy", after: null } },
      { delivery: "5", result: { status: "doubt", reason: "timeout" } },
    ],
  },
];

/** What a store keeps of many deliveries in one request. */
export const registerBatches = (register: Register) => {
  register("a batch comes back as it was written", async ({ run }) => {
    const read = (id: string) => run(({ batches }) => batches.read(id));

    expectSame("nobody wrote it", await read("one"), null);

    for (const lifecycle of LIFECYCLES) {
      const batch = toBatch("one", { changed: 2000.5, lifecycle });

      await run(({ batches }) => batches.write(batch));

      expectSame(lifecycle.state, await read("one"), batch);
    }

    await run(({ batches }) => batches.write(toBatch("other")));
    await run(({ batches }) => batches.remove("one"));
    await run(({ batches }) => batches.remove("nobody wrote it"));

    expectSame("it is gone", await read("one"), null);
    expectSame("the other one is not", await read("other"), toBatch("other"));
  });

  register("nobody seals a batch that somebody closed", async (tested) => {
    await tested.run(({ batches }) => batches.write(toBatch("one")));

    const { second, hasWaited } = await compete(
      tested,
      async ({ lock, batches }) => {
        await lock("batch one");
        await batches.write(toBatch("one", { lifecycle: { state: "void" } }));
      },
      async ({ lock, batches }) => {
        await lock("batch one");

        return batches.read("one");
      },
    );

    expectSame("it waits", hasWaited, true);
    expectSame("and sees it", second?.lifecycle.state, "void");
  });
};
