import { getLeaveUrl } from "src/engine/delivering/getLeaveUrl";
import { renderMessages } from "src/engine/delivering/renderMessages";
import { getNotification } from "src/engine/getNotification";
import type { Occasion } from "src/examples/types/Occasion";
import type { Shot } from "src/examples/types/Shot";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { PersonRecord } from "src/types/internal/PersonRecord";

/** The words, as the worker would write them. Nobody is asked if this person may have it. */
export const renderOccasion = async (
  app: AppImplementation,
  occasion: Occasion,
  {
    name,
    channel,
    to,
    now,
  }: { name: string; channel: string; to: PersonRecord; now: number },
): Promise<Shot> => {
  const { label } = occasion;

  if (occasion.status === "invalid") {
    return { status: "failed", label, error: occasion.error };
  }

  const isNews = getNotification(app, name).kind === "news";

  try {
    const { content } = await renderMessages(app, {
      name,
      channel,
      to,
      now,
      going: occasion.going,
      unsubscribe: isNews ? getLeaveUrl(app, "example") : null,
    });

    return { status: "rendered", label, content };
  } catch (error) {
    return { status: "failed", label, error };
  }
};
