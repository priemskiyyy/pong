import { getNotification } from "src/engine/getNotification";
import { readData } from "src/engine/sending/readData";
import { describeError } from "src/engine/values/describeError";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Example } from "src/types/internal/Example";
import type { LockedExample } from "src/types/internal/LockedExample";
import { PongError } from "src/utils/PongError";

/** An example as it would be stored, but without its secrets. */
export const lockExample = async (
  app: AppImplementation,
  name: string,
  example: Example,
): Promise<LockedExample> => {
  const notification = getNotification(app, name);

  const isSecret = (field: string) =>
    notification.fields.get(field)?.type === "secret";

  try {
    const { data } = await readData(app, notification, example.data);
    const fields = Object.keys(data).sort();

    return {
      data: Object.fromEntries(
        Object.entries(data).filter(([field]) => !isSecret(field)),
      ),
      secrets: fields.filter(isSecret),
    };
  } catch (cause) {
    throw new PongError({
      code: "INVALID_DATA",
      message: `An example of ${name} is broken: ${describeError(cause)}`,
      cause,
    });
  }
};
