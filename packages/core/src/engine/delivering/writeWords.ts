import { writeRequest } from "src/engine/delivering/writeRequest";
import { reportThrow } from "src/engine/reportThrow";
import { withPatience } from "src/engine/values/withPatience";
import type { Asked } from "src/types/internal/Asked";
import type { Engine } from "src/types/internal/Engine";
import type { Going } from "src/types/internal/Going";
import type { Prepared } from "src/types/internal/Prepared";
import type { StoredDelivery } from "src/types/StoredDelivery";

type Written = {
  ready: Prepared["ready"];
  /** The ids of those that it is about. */
  included: Set<string>;
};

const toIds = (going: Going[]) => new Set(going.map(({ stored }) => stored.id));

/** The words for all that may go. If there are none, each message is tried alone, and the others go without the one that has none. */
export const writeWords = async (
  engine: Engine,
  delivery: StoredDelivery,
  options: {
    name: string;
    going: Going[];
    asked: Extract<Asked, { status: "go" }>;
    now: number;
  },
): Promise<Written> => {
  const { name, going, asked, now } = options;

  const write = async ([first, ...others]: Going[]) => {
    if (first === undefined) {
      return null;
    }

    try {
      return await withPatience(engine.environment.patience, () =>
        writeRequest(engine, delivery, {
          name,
          going: [first, ...others],
          asked,
          now,
        }),
      );
    } catch (error) {
      reportThrow(engine, delivery, error);

      return null;
    }
  };

  const together = await write(going);

  if (together !== null) {
    return { ready: together, included: toIds(going) };
  }

  if (going.length === 1) {
    return { ready: null, included: new Set() };
  }

  const alone = await Promise.all(going.map((one) => write([one])));
  const others = going.filter((_, index) => alone[index] !== null);

  // If each of them has words alone, none of them is the reason.
  const ready = others.length < going.length ? await write(others) : null;

  return { ready, included: ready === null ? new Set() : toIds(others) };
};
