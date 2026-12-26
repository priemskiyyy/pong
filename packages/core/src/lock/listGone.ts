import { getToday } from "src/engine/getToday";
import type { CheckedLock } from "src/types/CheckedLock";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Lock } from "src/types/Lock";

/** The names that messages wait under, and that this app does not know any more. */
export const listGone = (
  app: AppImplementation,
  { notifications }: Lock,
): CheckedLock["breaks"] =>
  Object.entries(notifications).flatMap(
    ([name, { formerly }]): CheckedLock["breaks"] => {
      const today = getToday(app, name);

      if (!app.notifications.has(today)) {
        return [
          {
            name,
            reason: "gone",
            why: `Nobody serves it any more, so what waits is lost. Does it have another name now? Then say so: serve(..., { renamed: { "${name}": "<its new name>" } })`,
          },
        ];
      }

      return formerly.flatMap((old): CheckedLock["breaks"] => {
        if (getToday(app, old) === today) {
          return [];
        }

        return [
          {
            name: old,
            reason: "gone",
            why: `It was renamed to ${name}, and \`renamed\` does not say so any more. What waits under the old name is lost, and what people switched off is on again`,
          },
        ];
      });
    },
  );
