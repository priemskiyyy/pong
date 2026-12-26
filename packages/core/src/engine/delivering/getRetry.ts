import { waitUntil } from "src/engine/delivering/waitUntil";
import { MINUTE } from "src/engine/time/MINUTE";
import type { Verdict } from "src/types/internal/Verdict";
import type { StoredDelivery } from "src/types/StoredDelivery";

const RETRIES = 3;

/** Our user's own code threw, or cannot read what was stored. After a deploy, another worker may already be able to. */
export const getRetry = (
  { messages }: StoredDelivery,
  options: { id: string; reason: "threw" | "outdated"; now: number },
): Verdict => {
  const { id, reason, now } = options;
  const threw = messages.find((message) => message.id === id)?.threw ?? 0;

  if (threw >= RETRIES) {
    return { status: "end", outcome: { status: "failed", reason } };
  }

  return waitUntil(now + MINUTE, { hasThrown: true });
};
