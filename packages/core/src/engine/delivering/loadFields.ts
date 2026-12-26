import { loadEntities } from "src/engine/delivering/loadEntities";
import type { Loaded } from "src/types/internal/Loaded";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { Settle } from "src/types/internal/Settle";
import type { Values } from "src/types/internal/Values";

/** Reads every entity of these messages, with one read for each kind, and then puts them where the ids are. */
export const loadFields = async (
  settle: Settle,
  { fields }: NotificationImplementation,
  messages: Values[],
): Promise<(message: Values) => Loaded> => {
  const finders = await Promise.all(
    [...fields].flatMap(([name, field]) => {
      if (field.type !== "entity" || messages.length === 0) {
        return [];
      }

      const ids = messages.map((message) => message[name]);

      return [
        loadEntities(settle, { ...field, name }, ids).then((find) => ({
          name,
          find,
        })),
      ];
    }),
  );

  return (message) => {
    const data = { ...message };

    for (const { name, find } of finders) {
      const entity = find(data[name]);

      if (entity === undefined) {
        return { status: "gone" };
      }

      data[name] = entity;
    }

    return { status: "loaded", data };
  };
};
