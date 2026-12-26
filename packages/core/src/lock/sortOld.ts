import { findMisfit } from "src/lock/findMisfit";
import type { CheckedLock } from "src/types/CheckedLock";
import type { LockedExample } from "src/types/internal/LockedExample";
import type { LockedNotification } from "src/types/internal/LockedNotification";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";

/** Which of the old data would still go today, and what is lost. */
export const sortOld = async (
  name: string,
  notification: NotificationImplementation,
  before: LockedNotification[],
) => {
  const { who } = notification;
  const kept: LockedExample[] = [];
  const breaks: CheckedLock["breaks"] = [];

  for (const { to, examples } of before) {
    if (to !== who) {
      breaks.push({
        name,
        reason: "other-people",
        why: `It went to a ${to} and goes to a ${who} now, so what waits for a ${to} is lost`,
      });

      continue;
    }

    for (const example of examples) {
      const misfit = await findMisfit(notification, example);

      if (misfit === null) {
        kept.push(example);
      } else {
        breaks.push({
          name,
          reason: "outdated",
          why: `What waits does not fit any more. ${misfit}`,
        });
      }
    }
  }

  return { kept, breaks };
};
