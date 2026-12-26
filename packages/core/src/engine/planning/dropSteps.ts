import type { MemoryDatabase } from "src/store/MemoryDatabase";

/** Leaves the last step on each channel. */
const dropOlder = (history: MemoryDatabase["history"], message: string) => {
  const last = new Map<string, string>();

  for (const [step, { row }] of history.list(`message ${message}`)) {
    const before = last.get(row.channel);

    if (before !== undefined) {
      history.remove(before);
    }

    last.set(row.channel, step);
  }
};

/** Of what still waits, only where it stands now. A plugin that says "one more minute" for three days would leave thousands of steps, and each of them reads all before it. */
export const dropSteps = ({ deliveries, history }: MemoryDatabase) => {
  for (const [, { row }] of deliveries.list("state pending")) {
    for (const { id } of row.messages) {
      dropOlder(history, id);
    }
  }
};
