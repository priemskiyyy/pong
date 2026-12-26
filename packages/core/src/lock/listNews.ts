import type { Variant } from "src/examples/types/Variant";
import { describeExample } from "src/examples/variants/describeExample";
import { writeExample } from "src/lock/writeExample";
import type { CheckedLock } from "src/types/CheckedLock";
import type { Comparison } from "src/types/internal/Comparison";
import type { LockedExample } from "src/types/internal/LockedExample";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";

type Today = {
  notification: NotificationImplementation;
  examples: LockedExample[];
  variants: Variant[];
};

/** What an app may leave out now, and could not before, or nobody has said so. */
const listUnknown = async (
  { notification, variants }: Today,
  known: LockedExample[],
) => {
  const descriptions = new Set<string>();
  const labels: string[] = [];

  for (const example of known) {
    descriptions.add(await describeExample(notification, example));
  }

  for (const { label, example } of variants) {
    if (!descriptions.has(await describeExample(notification, example))) {
      labels.push(label);
    }
  }

  return [...new Set(labels)];
};

/** What breaks nothing today, but would go unnoticed later if the lock file never heard of it. */
export const listNews = async (
  { name, before, today }: Comparison,
  now: Today,
): Promise<CheckedLock["news"]> => {
  if (before.length === 0) {
    return [{ name, reason: "new", why: "The lock file does not know it yet" }];
  }

  const news: CheckedLock["news"] = [];
  const names = new Set(before.flatMap(({ formerly }) => formerly));
  const channels = new Set(before.flatMap(({ channels }) => channels));
  const known = before.flatMap(({ examples }) => examples);
  const written = new Set(known.map(writeExample));

  const unknown = new Set(now.examples.map(writeExample));

  for (const example of written) {
    unknown.delete(example);
  }

  const labels = await listUnknown(now, known);

  for (const old of today.formerly) {
    if (!names.has(old)) {
      news.push({ name, reason: "renamed", why: `It was ${old} before` });
    }
  }

  for (const channel of today.channels) {
    if (!channels.has(channel)) {
      news.push({
        name,
        reason: "new-channel",
        why: `It goes by ${channel} now`,
      });
    }
  }

  if (unknown.size > 0) {
    news.push({
      name,
      reason: "new-data",
      why: `The lock file does not know ${unknown.size} of its examples yet`,
    });
  }

  if (labels.length > 0) {
    news.push({
      name,
      reason: "new-data",
      why: `The lock file does not know yet that it also goes ${labels.join(", or ")}`,
    });
  }

  return news;
};
