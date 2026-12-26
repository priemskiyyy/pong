import { describeExample } from "src/examples/variants/describeExample";
import { writeExample } from "src/lock/writeExample";
import type { LockedExample } from "src/types/internal/LockedExample";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";

/** What the file remembers: today's examples, each of them, and of the others the first one that asks the schemas something new. Those are what the file knew, because such a message may still wait, and what nobody wrote an example for. */
export const listExamples = async (
  notification: NotificationImplementation,
  { today, others }: { today: LockedExample[]; others: LockedExample[] },
) => {
  const examples = [
    ...new Map(today.map((one) => [writeExample(one), one])).values(),
  ];

  const known = new Set<string>();

  for (const example of examples) {
    known.add(await describeExample(notification, example));
  }

  for (const example of others) {
    const description = await describeExample(notification, example);

    if (!known.has(description)) {
      known.add(description);
      examples.push(example);
    }
  }

  return examples;
};
