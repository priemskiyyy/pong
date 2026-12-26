import { getNames } from "src/engine/getNames";
import { getNotification } from "src/engine/getNotification";
import { encode } from "src/engine/values/encode";
import { getId } from "src/engine/values/getId";
import { toPersonKey } from "src/engine/values/toPersonKey";
import { toPlain } from "src/engine/values/toPlain";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { FieldImplementation } from "src/types/internal/FieldImplementation";
import type { JsonObject } from "src/types/internal/JsonObject";
import type { Values } from "src/types/internal/Values";
import type { Which } from "src/types/internal/Which";
import { PongError } from "src/utils/PongError";

const readValue = (
  field: string,
  implementation: FieldImplementation | undefined,
  value: unknown,
) => {
  if (implementation === undefined || implementation.type === "secret") {
    throw new PongError({
      code: "INVALID_DATA",
      message: `Nothing can be found by "${field}"`,
    });
  }

  const isEntity = implementation.type === "entity";
  const given = isEntity ? getId(value) : value;

  const { schema } = isEntity ? { schema: implementation.id } : implementation;
  const encoded = encode(schema, given);

  if (given !== undefined && encoded.status === "invalid") {
    throw new PongError({
      code: "INVALID_DATA",
      message: `${field}: ${encoded.message}`,
    });
  }

  const plain =
    encoded.status === "valid" ? toPlain(field, encoded.value) : undefined;

  // An undefined value would otherwise mean every message, and drop them all.
  if (plain === undefined) {
    throw new PongError({
      code: "INVALID_DATA",
      message: `${field} is undefined. Leave it out to mean any`,
    });
  }

  if (isEntity) {
    return { id: plain };
  }

  return plain;
};

/** `{ to, room }` as `seen`, `cancel` and `explain` get it. */
export const readWhich = (
  app: AppImplementation,
  name: string,
  which: Values,
): Which => {
  const { fields, who } = getNotification(app, name);
  const { to, ...values } = which;
  const data: JsonObject = {};

  for (const [field, value] of Object.entries(values)) {
    data[field] = readValue(field, fields.get(field), value);
  }

  return {
    names: getNames(app, name),
    person: "to" in which ? toPersonKey(who, to) : null,
    data,
  };
};
