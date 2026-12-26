import { isRecord } from "src/engine/values/isRecord";

/** An address as a person writes it: `bob@example.com`, or `token t1`. */
export const describeAddress = (address: unknown) => {
  if (typeof address === "string") {
    return address;
  }

  if (!isRecord(address)) {
    return JSON.stringify(address);
  }

  return Object.entries(address)
    .map(([field, value]) => {
      if (typeof value === "string") {
        return `${field} ${value}`;
      }

      return `${field} ${JSON.stringify(value)}`;
    })
    .join(", ");
};
