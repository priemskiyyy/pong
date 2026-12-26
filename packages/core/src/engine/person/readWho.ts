import { toPersonKey } from "src/engine/values/toPersonKey";
import { PongError } from "src/utils/PongError";

/** `{ user: bob }` says which kind of person, and who. */
export const readWho = (someone: object) => {
  const entries: [string, unknown][] = Object.entries(someone);

  const [found, ...others] = entries.filter(([, value]) => value !== undefined);

  if (found === undefined || others.length > 0) {
    throw new PongError({
      code: "INVALID_DATA",
      message: "A person is named by one kind, for example { user: { id } }",
    });
  }

  const [who, value] = found;

  return { who, person: toPersonKey(who, value) };
};
