import { getId } from "src/engine/values/getId";
import { isRecord } from "src/engine/values/isRecord";
import { toPlain } from "src/engine/values/toPlain";
import { toStableJson } from "src/engine/values/toStableJson";
import { PongError } from "src/utils/PongError";

/** A text that is the same for the same value. Something with an id is the same if its id is. */
export const compare = (by: string, value: unknown) => {
  const compared = toPlain(by, isRecord(value) ? getId(value) : value);

  if (compared === undefined || compared === null) {
    throw new PongError({
      code: "INVALID_DATA",
      message: `${by} returned nothing that could be compared`,
    });
  }

  return toStableJson(compared);
};
