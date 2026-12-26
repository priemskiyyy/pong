import { isWaiting } from "src/testing/store/isWaiting";
import type { Tested } from "src/testing/store/Tested";
import type { StoreTransaction } from "src/types/StoreTransaction";

/** The second transaction begins when the first one has done its work, and before it commits. */
export const compete = async <First, Second>(
  { run, createGate }: Pick<Tested, "run" | "createGate">,
  first: (transaction: StoreTransaction) => Promise<First>,
  second: (transaction: StoreTransaction) => Promise<Second>,
) => {
  const worked = createGate();
  const finished = createGate();

  const holding = run(async (transaction) => {
    const value = await first(transaction);

    worked.open();
    await finished.opened;

    return value;
  });

  await Promise.race([worked.opened, holding]);

  const competing = run(second);

  const hasWaited = await isWaiting(competing);

  finished.open();

  return { first: await holding, second: await competing, hasWaited };
};
