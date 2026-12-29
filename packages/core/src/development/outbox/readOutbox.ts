import { listErrors } from "src/development/outbox/listErrors";
import { listSent } from "src/development/outbox/listSent";
import { listStopped } from "src/development/outbox/listStopped";
import { listWaiting } from "src/development/outbox/listWaiting";
import { readRows } from "src/development/outbox/readRows";
import type { Outbox } from "src/development/types/Outbox";
import type { Stage } from "src/development/types/Stage";

/** Of two at the same moment, the one that came later stands first. */
const sortNewest = <Row extends { at: Date }>(rows: Row[]) =>
  rows.reverse().sort((one, other) => other.at.getTime() - one.at.getTime());

/** Everything that the page shows. */
export const readOutbox = async ({
  engine,
  notebook,
  standIns,
}: Pick<Stage, "engine" | "notebook" | "standIns">): Promise<Outbox> => {
  const { app, environment } = engine;
  const { letters, errors, holds } = notebook;

  const mentioned = [...letters, ...errors].flatMap(({ delivery }) =>
    (delivery?.messages ?? []).map(({ id }) => id),
  );

  const rows = await readRows(engine, mentioned);
  const now = environment.now();

  // These left after the store was read, and in what it said they still wait.
  const later = notebook.letters.filter((letter) => !letters.includes(letter));

  return {
    now: new Date(now),
    ahead: now - Date.now(),
    sent: sortNewest(listSent(app, rows, notebook)),
    waiting: listWaiting(app, rows, later)
      .map((row) => ({ ...row, held: holds.find(row.id, row.until) }))
      .sort((one, other) => one.until.getTime() - other.until.getTime()),
    stopped: sortNewest(listStopped(app, rows, holds)),
    errors: sortNewest(listErrors(app, rows, errors)),
    failing: [...standIns].flatMap(([channel, { troubles }]) =>
      troubles.map((how) => ({ channel, how })),
    ),
  };
};
