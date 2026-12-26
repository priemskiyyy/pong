import type { Parsed } from "src/types/internal/Parsed";
import type { StandardSchema } from "src/types/StandardSchema";

export const validate = async (
  schema: StandardSchema,
  value: unknown,
): Promise<Parsed> => {
  const result = await schema["~standard"].validate(value);

  if (result.issues === undefined) {
    return { status: "valid", value: result.value };
  }

  const [issue] = Array.from(result.issues);

  return { status: "invalid", message: issue?.message ?? "Invalid value" };
};
