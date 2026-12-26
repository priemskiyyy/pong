import { readExamples } from "src/examples/readExamples";
import { checkExamples } from "src/lock/checkExamples";
import type { CheckedLock } from "src/types/CheckedLock";
import type { ExamplesOf } from "src/types/ExamplesOf";
import type { AnyServed } from "src/types/internal/AnyServed";
import type { GivenShowcase } from "src/types/internal/GivenShowcase";

/**
 * What the next deploy would do to messages that wait, because their names and their data are in your database. `lock` is what `pong check --update` wrote, or `null` if there is no file yet.
 *
 * @example
 * ```ts
 * test("the next deploy breaks nothing that waits", async () => {
 *   const { breaks, news } = await checkLock(served, { examples, lock });
 *
 *   expect([...breaks, ...news]).toEqual([]);
 * });
 * ```
 */
export async function checkLock<App extends AnyServed>(
  served: App,
  options: { examples: ExamplesOf<App>; lock: object | null },
): Promise<CheckedLock>;

export async function checkLock(
  served: AnyServed,
  { examples, lock }: Pick<GivenShowcase, "examples"> & { lock: unknown },
): Promise<CheckedLock> {
  const { implementation } = served["~pong"];

  return checkExamples(
    implementation,
    readExamples(implementation, examples),
    lock,
  );
}
