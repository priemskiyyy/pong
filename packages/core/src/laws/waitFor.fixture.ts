import type { RunnerTestCase } from "vitest";
import { TestRunner, vi } from "vitest";

/** So that this says what is missing, before the test only says that its time is over. */
const REST = 250;

/** Until the check holds, however slow this computer is. Nothing but the test itself has a limit. */
export const waitFor = <Value>(check: () => Value | Promise<Value>) => {
  const test = TestRunner.getCurrentTest<RunnerTestCase | undefined>();

  if (test?.result?.startTime === undefined) {
    throw new Error("Only a test that runs can wait");
  }

  const end = test.result.startTime + test.timeout - REST;

  return vi.waitFor(check, { timeout: end - vi.getRealSystemTime() });
};
