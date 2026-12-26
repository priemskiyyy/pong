import type { AppImplementation } from "src/types/internal/AppImplementation";

/** The link behind which this token is known. */
export const getLeaveUrl = (
  { plugins }: Pick<AppImplementation, "plugins">,
  token: string,
) => {
  for (const { unlocks } of plugins) {
    if (unlocks?.type !== "news") {
      continue;
    }

    const link = new URL(unlocks.url);

    link.searchParams.set("token", token);

    return link.href;
  }

  throw new Error("Add consent() to plugins to send news");
};
