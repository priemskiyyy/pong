import { Cause, Exit, Schema } from "effect";
import { isEffectSchema } from "src/effect/schemas/isEffectSchema";
import { readSchema } from "src/engine/setup/readSchema";
import { describeError } from "src/engine/values/describeError";
import type { EncodedSchema } from "src/types/internal/EncodedSchema";

/** An Effect Schema as the engine knows schemas: what the caller passes is encoded for the database, and decoded again when it leaves. */
export const adoptSchema = (name: string, value: unknown): EncodedSchema => {
  if (!isEffectSchema(value)) {
    return readSchema(name, value);
  }

  const encode = Schema.encodeUnknownExit(value);

  return {
    "~standard": Schema.toStandardSchemaV1(value)["~standard"],
    "~encode": (given) => {
      const exit = encode(given);

      if (Exit.isSuccess(exit)) {
        return { status: "valid", value: exit.value };
      }

      return {
        status: "invalid",
        message: describeError(Cause.squash(exit.cause)),
      };
    },
  };
};
