import { encode } from "src/engine/values/encode";
import { getId } from "src/engine/values/getId";
import { toPlain } from "src/engine/values/toPlain";
import { validate } from "src/engine/values/validate";
import type { FieldImplementation } from "src/types/internal/FieldImplementation";
import { PongError } from "src/utils/PongError";

const refuseInput = (
  name: string,
  { type }: FieldImplementation,
  reason: string,
): never => {
  // Some schemas repeat the value in their message.
  const message =
    type === "secret"
      ? `${name} does not fit its schema`
      : `${name}: ${reason}`;

  throw new PongError({ code: "INVALID_DATA", message });
};

/** One field as it was passed: checked, but not parsed, because it is parsed when it leaves. */
export const readInput = async (
  name: string,
  field: FieldImplementation,
  value: unknown,
) => {
  const isEntity = field.type === "entity";
  const schema = isEntity ? field.id : field.schema;
  const encoded = encode(schema, isEntity ? getId(value) : value);

  if (encoded.status === "invalid") {
    return refuseInput(name, field, encoded.message);
  }

  const plain = toPlain(name, encoded.value);
  const parsed = await validate(schema, plain);

  if (parsed.status === "invalid") {
    return refuseInput(name, field, parsed.message);
  }

  if (!isEntity) {
    return { plain, parsed: parsed.value };
  }

  if (plain === undefined) {
    throw new PongError({
      code: "INVALID_DATA",
      message: `${name} has no id. Pass { id }`,
    });
  }

  return { plain: { id: plain }, parsed: { id: parsed.value } };
};
