import { createHash } from "node:crypto";

/** The real one works on a thread of its own, and how long that takes is nothing that tear decides. The result is the same. */
export const hashAtOnce = () => {
  Object.defineProperty(crypto.subtle, "digest", {
    configurable: true,
    value: async (_name: string, data: Uint8Array) =>
      new Uint8Array(createHash("sha256").update(data).digest()).buffer,
  });
};
