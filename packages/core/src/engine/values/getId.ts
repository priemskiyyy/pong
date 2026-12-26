import { isRecord } from "src/engine/values/isRecord";

export const getId = (value: unknown) => {
  if (isRecord(value)) {
    return value.id;
  }

  return undefined;
};
