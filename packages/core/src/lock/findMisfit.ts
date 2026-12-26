import { parseField } from "src/engine/delivering/parseField";
import { validate } from "src/engine/values/validate";
import type { FieldImplementation } from "src/types/internal/FieldImplementation";
import type { LockedExample } from "src/types/internal/LockedExample";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { Parsed } from "src/types/internal/Parsed";

const readMessage = (parsed: Parsed) => {
  if (parsed.status === "valid") {
    return null;
  }

  return parsed.message;
};

/** What is wrong with one field, if this was stored and leaves today. */
const findProblem = async (
  field: string,
  implementation: FieldImplementation,
  { data, secrets }: LockedExample,
) => {
  const wasSecret = secrets.includes(field);

  if (implementation.type !== "secret" && wasSecret) {
    return "it was a secret, and people would read what was sealed";
  }

  if (implementation.type !== "secret") {
    return readMessage(await parseField(implementation, data[field]));
  }

  // Nobody writes a secret into a file, so nobody knows if an old one still fits.
  if (wasSecret) {
    return null;
  }

  if (data[field] !== undefined) {
    return "it is a secret now, and what waits has it open";
  }

  return readMessage(await validate(implementation.schema, undefined));
};

/** Would this still go, if it was stored before a deploy? Asks the schemas of today, like the engine does right before something leaves. */
export const findMisfit = async (
  { fields }: NotificationImplementation,
  example: LockedExample,
): Promise<string | null> => {
  for (const [field, implementation] of fields) {
    const problem = await findProblem(field, implementation, example);

    if (problem !== null) {
      return `${field}: ${problem}`;
    }
  }

  return null;
};
