import { compareTexts } from "src/engine/compareTexts";
import { getNames } from "src/engine/getNames";
import { getToday } from "src/engine/getToday";
import { listVariants } from "src/examples/variants/listVariants";
import { listExamples } from "src/lock/listExamples";
import { listGone } from "src/lock/listGone";
import { listNews } from "src/lock/listNews";
import { listWarnings } from "src/lock/listWarnings";
import { sortOld } from "src/lock/sortOld";
import type { CheckedLock } from "src/types/CheckedLock";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { LockedExample } from "src/types/internal/LockedExample";
import type { Lock } from "src/types/Lock";

/** The app of today, next to what the lock file says that messages wait as. */
export const compareLock = async (
  app: AppImplementation,
  examples: Map<string, LockedExample[]>,
  before: Lock,
): Promise<CheckedLock> => {
  const checked: CheckedLock = {
    breaks: listGone(app, before),
    warnings: [],
    news: [],
    lock: { version: 1, notifications: {} },
  };

  const old = Object.entries(before.notifications);

  const today = [...app.notifications].sort(([one], [other]) =>
    compareTexts(one, other),
  );

  for (const [name, notification] of today) {
    const given = examples.get(name) ?? [];
    const [, ...formerly] = getNames(app, name);

    const known = old.flatMap(([one, locked]) => {
      if (getToday(app, one) !== name) {
        return [];
      }

      return [locked];
    });

    const { kept, breaks } = await sortOld(name, notification, known);
    const variants = await listVariants(notification, given);

    const comparison = {
      name,
      before: known,
      today: {
        kind: notification.kind,
        to: notification.who,
        channels: [...notification.channels.keys()].sort(compareTexts),
        formerly: formerly.sort(compareTexts),
        examples: await listExamples(notification, {
          today: given,
          others: [...kept, ...variants.map(({ example }) => example)],
        }),
      },
    };

    checked.breaks.push(...breaks);
    checked.warnings.push(...listWarnings(comparison));
    checked.news.push(
      ...(await listNews(comparison, {
        notification,
        examples: given,
        variants,
      })),
    );
    checked.lock.notifications[name] = comparison.today;
  }

  return checked;
};
