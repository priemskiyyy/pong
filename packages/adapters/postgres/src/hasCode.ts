import { isRecord } from "src/rows/isRecord";

/** Did Postgres answer with one of these codes? Drizzle wraps the error of its driver. */
export const hasCode = (error: unknown, codes: string[]): boolean => {
  if (!isRecord(error)) {
    return false;
  }

  return (
    codes.some((code) => code === error.code) || hasCode(error.cause, codes)
  );
};
