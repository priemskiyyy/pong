import { hasUnknown } from "src/engine/delivering/hasUnknown";
import { listMarked } from "src/engine/delivering/listMarked";
import { markUnknown } from "src/engine/delivering/markUnknown";
import { validate } from "src/engine/values/validate";
import type { StandardSchema } from "src/types/StandardSchema";

/** Some schemas drop what they do not know, and others hand it on. Of those, nobody can tell which fields they need. */
export const handsOnMore = async (schema: StandardSchema, data: unknown) => {
  const all = await validate(schema, markUnknown(data));

  if (all.status === "valid") {
    return hasUnknown(all.value);
  }

  // One object that refuses it speaks for all of them, so each is asked alone.
  for (const marked of listMarked(data)) {
    const one = await validate(schema, marked);

    if (one.status === "valid" && hasUnknown(one.value)) {
      return true;
    }
  }

  return false;
};
