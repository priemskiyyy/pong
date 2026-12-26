import { isTimeout } from "src/engine/delivering/isTimeout";
import type { Reply } from "src/types/internal/Reply";

/** What something that was thrown means for a message that was handed over: nobody knows. */
export const toDoubt = (
  error: unknown,
): Extract<Reply, { status: "doubt" }> => ({
  status: "doubt",
  reason: isTimeout(error) ? "timeout" : "crashed",
});
