import { describeDelivery } from "src/development/outbox/describeDelivery";
import { listData } from "src/development/outbox/listData";
import type { Outbox } from "src/development/types/Outbox";
import type { Rows } from "src/development/types/Rows";
import type { AppImplementation } from "src/types/internal/AppImplementation";

type Waiting = Omit<Outbox["waiting"][number], "held">[];

export const listWaiting = (app: AppImplementation, rows: Rows): Waiting =>
  rows.deliveries.flatMap((delivery): Waiting => {
    const { id, lifecycle, due, waits, unless, messages } = delivery;

    // What is on its way right now stands among the letters already.
    if (lifecycle.state === "done" || lifecycle.state === "sending") {
      return [];
    }

    return [
      {
        ...describeDelivery(app, delivery),
        id,
        until: new Date(due),
        for: waits.for,
        unless,
        data: listData(
          app,
          rows,
          messages.map((message) => message.id),
        ),
      },
    ];
  });
