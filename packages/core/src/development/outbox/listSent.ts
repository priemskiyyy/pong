import { describeDelivery } from "src/development/outbox/describeDelivery";
import { isKnown } from "src/development/outbox/isKnown";
import { isLeftOut } from "src/development/outbox/isLeftOut";
import { isLetterOf } from "src/development/outbox/isLetterOf";
import { isStopped } from "src/development/outbox/isStopped";
import { listData } from "src/development/outbox/listData";
import { listIncluded } from "src/development/outbox/listIncluded";
import type { Letter } from "src/development/types/Letter";
import type { Outbox } from "src/development/types/Outbox";
import type { Rows } from "src/development/types/Rows";
import type { Holds } from "src/engine/planning/Holds";
import type { AppImplementation } from "src/types/internal/AppImplementation";

type Sent = Outbox["sent"];

/** What this process handed over, and before it what only the store knows about, because another process sent it. */
export const listSent = (
  app: AppImplementation,
  rows: Rows,
  { letters, holds }: { letters: Letter[]; holds: Holds },
): Sent => {
  const elsewhere = rows.deliveries.flatMap((delivery): Sent => {
    const { id, lifecycle } = delivery;
    const included = listIncluded(rows, delivery, isStopped);

    if (
      lifecycle.state !== "done" ||
      lifecycle.left === null ||
      included.length === 0 ||
      letters.some((letter) => isLetterOf(letter, delivery))
    ) {
      return [];
    }

    const at = new Date(lifecycle.left);

    return [
      {
        ...describeDelivery(app, delivery),
        id,
        at,
        letter: null,
        held: holds.find(id, at),
        data: listData(app, rows, included),
      },
    ];
  });

  const here = letters.map((letter): Sent[number] => {
    const { id, at, channel, notification, address, content, delivery } =
      letter;

    if (delivery === null || !isKnown(rows, delivery)) {
      const nothing = { to: null, letter: null, held: null, data: [] };

      return { id, at, channel, notification, ...nothing };
    }

    return {
      ...describeDelivery(app, delivery),
      id,
      at,
      letter: { address, content },
      held: holds.find(delivery.id, at),
      data: listData(app, rows, listIncluded(rows, delivery, isLeftOut)),
    };
  });

  return [...elsewhere, ...here];
};
