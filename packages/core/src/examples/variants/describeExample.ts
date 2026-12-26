import { describeShape } from "src/examples/variants/describeShape";
import { listPlaces } from "src/examples/variants/listPlaces";
import { replaceAt } from "src/examples/variants/replaceAt";
import { findMisfit } from "src/lock/findMisfit";
import type { Json } from "src/types/internal/Json";
import type { LockedExample } from "src/types/internal/LockedExample";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";

/** What nobody would allow by name. A schema that takes it takes about any text, or any number. */
const STRANGERS = new Map<string, Json>([
  ["string", "pong: any text"],
  ["number", 7919],
]);

/** The same text for two examples that ask the schemas the same question. The words of an enum are different questions, and two names are not. */
export const describeExample = async (
  notification: NotificationImplementation,
  example: LockedExample,
) => {
  const { secrets } = example;
  let { data } = example;

  for (const { path, value } of listPlaces(example.data)) {
    const stranger = STRANGERS.get(typeof value);

    if (stranger === undefined) {
      continue;
    }

    const changed = replaceAt(data, path, stranger);

    if ((await findMisfit(notification, { data: changed, secrets })) === null) {
      data = changed;
    }
  }

  return `${describeShape(data)} ${secrets.join()}`;
};
