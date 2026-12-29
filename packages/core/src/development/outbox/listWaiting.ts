import { describeDelivery } from "src/development/outbox/describeDelivery";
import { isLetterOf } from "src/development/outbox/isLetterOf";
import { listData } from "src/development/outbox/listData";
import type { Letter } from "src/development/types/Letter";
import type { Outbox } from "src/development/types/Outbox";
import type { Rows } from "src/development/types/Rows";
import type { AppImplementation } from "src/types/internal/AppImplementation";

type Waiting = Omit<Outbox["waiting"][number], "held">[];

export const listWaiting = (
  app: AppImplementation,
  rows: Rows,
  later: Letter[] = [],
): Waiting =>
  rows.deliveries.flatMap((delivery): Waiting => {
    const { id, lifecycle, due, waits, unless, messages } = delivery;

    // What is on its way right now stands among the letters already.
    if (
      lifecycle.state === "done" ||
      lifecycle.state === "sending" ||
      later.some((letter) => isLetterOf(letter, delivery))
    ) {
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
