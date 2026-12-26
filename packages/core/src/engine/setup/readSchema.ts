import type { StandardSchema } from "src/types/StandardSchema";
import { PongError } from "src/utils/PongError";

const isSchema = (value: unknown): value is StandardSchema =>
  (typeof value === "object" || typeof value === "function") &&
  value !== null &&
  "~standard" in value;

export const readSchema = (name: string, value: unknown): StandardSchema => {
  if (isSchema(value)) {
    return value;
  }

  throw new PongError({
    code: "INVALID_CONFIGURATION",
    message: `"${name}" needs a schema that speaks Standard Schema, for example from Zod, Valibot or ArkType`,
  });
};
