import { isRecord } from "src/engine/values/isRecord";

/** Also works where there is no `process`. */
export const isProduction = () => {
  const process: unknown = Reflect.get(globalThis, "process");

  return (
    isRecord(process) &&
    isRecord(process.env) &&
    process.env.NODE_ENV === "production"
  );
};
