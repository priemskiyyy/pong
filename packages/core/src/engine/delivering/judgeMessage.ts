import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { PersonRecord } from "src/types/internal/PersonRecord";
import type { Settle } from "src/types/internal/Settle";
import type { Values } from "src/types/internal/Values";
import type { Verdict } from "src/types/internal/Verdict";

/** May they see it, and is it still true? Only `true` is a yes. */
export const judgeMessage = async (
  settle: Settle,
  { access, relevant }: NotificationImplementation,
  { data, to, now }: { data: Values; to: PersonRecord; now: number },
): Promise<Verdict> => {
  // Each gets a time of its own, because `now.setHours(0)` changes it.
  const createMessage = () => ({ ...data, to, now: new Date(now) });

  if (
    access !== "everyone" &&
    (await settle(access(createMessage()))) !== true
  ) {
    return { status: "end", outcome: { status: "dropped", by: "access" } };
  }

  if (relevant !== null && (await settle(relevant(createMessage()))) !== true) {
    return { status: "end", outcome: { status: "dropped", by: "relevant" } };
  }

  return { status: "go" };
};
