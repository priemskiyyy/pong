import { getVault } from "src/engine/getVault";
import { validate } from "src/engine/values/validate";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { Values } from "src/types/internal/Values";
import type { StandardSchema } from "src/types/StandardSchema";
import type { StoredMessage } from "src/types/StoredMessage";
import { PongError } from "src/utils/PongError";

/** Opens the secrets of a message. Only for the own content of a channel that may carry them. */
export const readSecrets = async (
  app: AppImplementation,
  { fields }: NotificationImplementation,
  { data }: StoredMessage,
) => {
  const secrets: Values = {};

  const read = async (schema: StandardSchema, sealed: unknown) => {
    if (typeof sealed !== "string") {
      return validate(schema, undefined);
    }

    return validate(schema, JSON.parse(await getVault(app).open(sealed)));
  };

  for (const [name, field] of fields) {
    if (field.type !== "secret") {
      continue;
    }

    const result = await read(field.schema, data?.[name]);

    // Not what is wrong with it: some schemas repeat the value in their message.
    if (result.status === "invalid") {
      throw new PongError({
        code: "INVALID_DATA",
        message: `The stored secret ${name} does not fit any more`,
      });
    }

    secrets[name] = result.value;
  }

  return secrets;
};
