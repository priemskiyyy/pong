import type { Variant } from "src/examples/types/Variant";
import { changeExample } from "src/examples/variants/changeExample";
import { describeExample } from "src/examples/variants/describeExample";
import type { LockedExample } from "src/types/internal/LockedExample";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";

/** What an app may send as well, although no example shows it: a field is missing, or it is null. */
export const listVariants = async (
  notification: NotificationImplementation,
  examples: LockedExample[],
): Promise<Variant[]> => {
  const possible: Variant[] = [];
  const variants: Variant[] = [];
  const known = new Set<string>();

  for (const example of examples) {
    known.add(await describeExample(notification, example));
  }

  for (const [index, example] of examples.entries()) {
    for (const change of await changeExample(notification, example)) {
      possible.push({ ...change, index });
    }
  }

  for (const variant of possible) {
    const description = await describeExample(notification, variant.example);

    if (!known.has(description)) {
      known.add(description);
      variants.push(variant);
    }
  }

  return variants;
};
