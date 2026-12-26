import { compareTexts } from "src/engine/compareTexts";
import { waitUntil } from "src/engine/delivering/waitUntil";
import { readDecision } from "src/engine/values/readDecision";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Verdict } from "src/types/internal/Verdict";
import type { Moment } from "src/types/Moment";

/** Every plugin is asked, so that their order changes nothing. Any drop wins, and otherwise the latest wait. */
export const askPlugins = async (
  { plugins, settle }: Pick<AppImplementation, "plugins" | "settle">,
  { now, sent, preference, ...plain }: Omit<Moment, "now"> & { now: number },
): Promise<Verdict> => {
  const drops: string[] = [];
  const waits: { by: string; until: number }[] = [];

  for (const { name, before } of plugins) {
    if (before === null) {
      continue;
    }

    const decision = readDecision(
      name,
      // Whatever one of them writes into it, the others do not see.
      await settle(
        before({
          ...structuredClone(plain),
          now: new Date(now),
          sent: { ...sent },
          preference,
        }),
      ),
    );

    if (decision.status === "drop") {
      drops.push(name);
    }

    if (decision.status === "wait") {
      waits.push({ by: name, until: decision.until.getTime() });
    }
  }

  const [by] = drops.sort();

  if (by !== undefined) {
    return { status: "end", outcome: { status: "dropped", by } };
  }

  const [longest] = waits.sort(
    (one, other) => other.until - one.until || compareTexts(one.by, other.by),
  );

  if (longest === undefined || longest.until <= now) {
    return { status: "go" };
  }

  return waitUntil(longest.until, { by: longest.by });
};
