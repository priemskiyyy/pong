import { isStopped } from "src/development/outbox/isStopped";
import { listData } from "src/development/outbox/listData";
import type { Outbox } from "src/development/types/Outbox";
import type { Rows } from "src/development/types/Rows";
import { getToday } from "src/engine/getToday";
import type { Holds } from "src/engine/planning/Holds";
import { toOutcome } from "src/engine/toOutcome";
import { readPersonKey } from "src/engine/values/readPersonKey";
import type { AppImplementation } from "src/types/internal/AppImplementation";

type Stopped = Outbox["stopped"];

/** One for each message and not for each delivery, because in a group one can be stopped and the others go. */
export const listStopped = (
  app: AppImplementation,
  rows: Rows,
  holds: Holds,
): Stopped =>
  [...rows.messages.values()].flatMap(({ id, name, person }) =>
    [...(rows.entries.get(id)?.values() ?? [])].flatMap(
      ({ at, channel, outcome }): Stopped => {
        if (!isStopped(outcome)) {
          return [];
        }

        const delivery = rows.deliveries.find(
          (one) =>
            one.channel === channel &&
            one.messages.some((message) => message.id === id),
        );

        return [
          {
            id: `${channel}:${id}`,
            at: new Date(at),
            channel,
            notification: getToday(app, name),
            to: readPersonKey(person),
            outcome: toOutcome(outcome),
            held: holds.find(delivery?.id ?? "", new Date(at)),
            data: listData(app, rows, [id]),
          },
        ];
      },
    ),
  );
