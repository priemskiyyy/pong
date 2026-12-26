/** All words of an outcome in one line, such as `failed address-gone`. */
export const describeOutcome = (outcome: object | undefined) =>
  Object.values<unknown>({ ...outcome })
    .filter((part) => typeof part === "string")
    .join(" ");
