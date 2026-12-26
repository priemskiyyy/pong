import type { Notification } from "src/types/Notification";

/** What `serve()` takes: features, and in each the notifications by name. One without a feature is let in here, so that `Fits` can say what to write instead. */
export type Tree = {
  [feature: string]: Notification | { [name: string]: Notification };
};
