import { parseField } from "src/engine/delivering/parseField";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { Values } from "src/types/internal/Values";
import type { StoredMessage } from "src/types/StoredMessage";
import { PongError } from "src/utils/PongError";

/** Reads what was stored with the schemas of today, without the secrets. Of an entity, that is its id. */
export const parseStored = async (
  { fields }: NotificationImplementation,
  { name, data }: StoredMessage,
): Promise<
  { status: "valid"; data: Values } | { status: "invalid"; error: PongError }
> => {
  const parsed: Values = {};

  for (const [field, implementation] of fields) {
    if (implementation.type === "secret") {
      continue;
    }

    const result = await parseField(implementation, data?.[field]);

    // Not what is wrong with it: some schemas repeat the value in their message, and plugins get to see this error.
    if (result.status === "invalid") {
      return {
        status: "invalid",
        error: new PongError({
          code: "INVALID_DATA",
          message: `A stored ${name} does not fit any more: look at ${field}`,
        }),
      };
    }

    parsed[field] = result.value;
  }

  return { status: "valid", data: parsed };
};
