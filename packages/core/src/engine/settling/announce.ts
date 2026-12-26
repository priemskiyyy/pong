import { getToday } from "src/engine/getToday";
import { toEvents } from "src/engine/toEvents";
import type { Engine } from "src/types/internal/Engine";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredEntry } from "src/types/StoredEntry";

/** Tells the plugins, after the commit. */
export const announce = (
  engine: Engine,
  { notification, person }: StoredDelivery,
  entries: StoredEntry[],
) => {
  const name = getToday(engine.app, notification.name);

  engine.reporter.report(
    toEvents({ notification: { ...notification, name }, person }, entries),
  );
};
