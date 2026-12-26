import { isList } from "src/engine/values/isList";
import type { Settle } from "src/types/internal/Settle";

/** What `people` or `load` found. */
export const readList = async (
  settle: Settle,
  name: string,
  answer: unknown,
) => {
  const found = await settle(answer);

  if (isList(found)) {
    return found;
  }

  throw new TypeError(`${name} has to return a list`);
};
