import type { Rows } from "src/development/types/Rows";
import { getToday } from "src/engine/getToday";
import type { AppImplementation } from "src/types/internal/AppImplementation";

/** What these messages were sent with. Without the secrets, and without what no version of today knows, because it may have been one. */
export const listData = (
  app: AppImplementation,
  { messages }: Rows,
  ids: string[],
) =>
  ids.flatMap((id) => {
    const { name = "", data = null } = messages.get(id) ?? {};

    if (data === null) {
      return [];
    }

    const fields = app.notifications.get(getToday(app, name))?.fields;

    return [
      Object.fromEntries(
        Object.entries(data).filter(
          ([field]) =>
            fields?.has(field) && fields.get(field)?.type !== "secret",
        ),
      ),
    ];
  });
