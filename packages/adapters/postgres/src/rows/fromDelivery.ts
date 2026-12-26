import type { StoredDelivery } from "@priemskiyyy/pong";
import { fromLifecycle } from "src/rows/fromLifecycle";
import { fromWaits } from "src/rows/fromWaits";
import { toTime } from "src/rows/toTime";

export const fromDelivery = ({
  id,
  notification,
  channel,
  person,
  group,
  unless,
  start,
  due,
  waits,
  tries,
  lifecycle,
  messages,
  copy,
}: StoredDelivery) => ({
  id,
  ...notification,
  channel,
  person,
  group_key: group,
  unless_channel: unless,
  start_at: toTime(start),
  due_at: toTime(due),
  ...fromWaits(waits),
  tries,
  ...fromLifecycle(lifecycle),
  messages,
  copy,
});
