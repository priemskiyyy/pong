import type { BatchAnswer } from "src/types/internal/BatchAnswer";

/** Did the provider say no? It need not remember that, so if the same batch goes out again, it can be a yes. */
export const isRefusal = ({ result }: Pick<BatchAnswer, "result">) =>
  result.status === "rejected";
