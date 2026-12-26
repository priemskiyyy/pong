import { parseStored } from "src/engine/delivering/parseStored";
import { getNotification } from "src/engine/getNotification";
import { readData } from "src/engine/sending/readData";
import { getId } from "src/engine/values/getId";
import { writeId } from "src/engine/values/writeId";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Example } from "src/types/internal/Example";
import type { Going } from "src/types/internal/Going";
import { PongError } from "src/utils/PongError";

/** The example as it would be right before it leaves: sent, stored, read again, and its entities loaded. */
export const readExample = async (
  app: AppImplementation,
  name: string,
  { data, loaded = {} }: Example,
): Promise<Going> => {
  const notification = getNotification(app, name);

  const stored = {
    ...(await readData(app, notification, data)),
    id: "example",
    name,
    person: "",
    sent: 0,
    seen: null,
    trace: null,
  };

  const parsed = await parseStored(notification, stored);

  if (parsed.status === "invalid") {
    throw parsed.error;
  }

  const filled = { ...parsed.data };

  for (const [field, implementation] of notification.fields) {
    if (implementation.type !== "entity") {
      continue;
    }

    const wanted = writeId(implementation.id, parsed.data[field]);
    const found = writeId(implementation.id, getId(loaded[field]));

    if (wanted !== found) {
      throw new PongError({
        code: "INVALID_DATA",
        message: `loaded.${field} has the id ${found}, but data.${field} has ${wanted}`,
      });
    }

    filled[field] = loaded[field];
  }

  return { stored, data: filled };
};
