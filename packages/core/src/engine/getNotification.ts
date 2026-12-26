import type { AppImplementation } from "src/types/internal/AppImplementation";

export const getNotification = (
  { notifications }: Pick<AppImplementation, "notifications">,
  name: string,
) => {
  const notification = notifications.get(name);

  if (notification === undefined) {
    throw new Error(`Nobody serves ${name}`);
  }

  return notification;
};
