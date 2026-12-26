import { isRecord } from "src/engine/values/isRecord";
import type { Notification } from "src/types/Notification";

/** Something that `pong.notification()` made. */
export const isNotification = (value: unknown): value is Notification =>
  isRecord(value) &&
  isRecord(value["~pong"]) &&
  value["~pong"].type === "notification";
