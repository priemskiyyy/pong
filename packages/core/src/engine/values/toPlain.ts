import { toJson } from "src/engine/values/toJson";
import { PongError } from "src/utils/PongError";

/** What the caller passed for this field, as it is stored. */
export const toPlain = (field: string, value: unknown) => {
  if (value === undefined) {
    return undefined;
  }

  try {
    return toJson(value);
  } catch (cause) {
    throw new PongError({
      code: "INVALID_DATA",
      message: `${field} waits in a database, so it must be plain data`,
      cause,
    });
  }
};
