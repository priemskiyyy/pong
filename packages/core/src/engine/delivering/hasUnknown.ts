import { UNKNOWN } from "src/engine/delivering/UNKNOWN";
import { isList } from "src/engine/values/isList";
import { isRecord } from "src/engine/values/isRecord";

const [NAME = ""] = Object.keys(UNKNOWN);

/** If the field that no schema knows came through one all the same. */
export const hasUnknown = (parsed: unknown): boolean => {
  if (isList(parsed)) {
    return parsed.some(hasUnknown);
  }

  return (
    isRecord(parsed) &&
    (NAME in parsed || Object.values(parsed).some(hasUnknown))
  );
};
