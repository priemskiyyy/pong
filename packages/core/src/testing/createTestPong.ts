import { HeldClock } from "src/engine/time/HeldClock";
import { startWorld } from "src/testing/startWorld";
import type { AnyServed } from "src/types/internal/AnyServed";
import type { PeopleOf } from "src/types/internal/PeopleOf";
import type { TestPong } from "src/types/TestPong";

/**
 * The same app with a clock you hold. The people are yours, and nothing leaves the process.
 *
 * @example
 * ```ts
 * const { notify, advance, outbox } = createTestPong(served, { now, people: { user: [bob] } });
 * ```
 */
export const createTestPong = <App extends AnyServed>(
  served: App,
  { now, people }: { now: Date; people: PeopleOf<App> },
): TestPong<App> => startWorld(served, { clock: new HeldClock(now), people });
