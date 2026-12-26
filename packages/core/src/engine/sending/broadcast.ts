import { getNotification } from "src/engine/getNotification";
import { readTimes } from "src/engine/sending/readTimes";
import { send } from "src/engine/sending/send";
import { toPersonKey } from "src/engine/values/toPersonKey";
import type { At } from "src/types/At";
import type { Engine } from "src/types/internal/Engine";
import type { Values } from "src/types/internal/Values";
import { PongError } from "src/utils/PongError";

const PAGE = 500;

const splitPages = (people: string[]) =>
  Array.from({ length: Math.ceil(people.length / PAGE) }, (_, index) =>
    people.slice(index * PAGE, (index + 1) * PAGE),
  );

/** Throws if nobody knows the zone of one of them. Later, that would stop it in the middle. */
const checkTimes = async (
  { app, environment }: Engine,
  { pages, ...options }: { who: string; pages: string[][]; at: At | undefined },
) => {
  const now = environment.now();

  for (const people of pages) {
    const getTime = await readTimes(app, { ...options, people });

    for (const person of people) {
      getTime(person, now);
    }
  }
};

/** Reads everybody first, so that too many means that nobody gets it, and not some of them. */
export const broadcast = async (
  engine: Engine,
  name: string,
  input: Values,
  options: {
    audience: (after: unknown) => Promise<unknown[]>;
    max: number;
    at?: At | undefined;
  },
): Promise<{ status: "queued"; people: { count: number } }> => {
  const { audience, max, at } = options;
  const { who } = getNotification(engine.app, name);
  const people = new Set<string>();
  let after: unknown = null;

  for (;;) {
    const page = await audience(after);

    if (page.length === 0) {
      break;
    }

    const { size } = people;

    for (const person of page) {
      people.add(toPersonKey(who, person));
    }

    if (people.size > max) {
      throw new PongError({
        code: "AUDIENCE_TOO_LARGE",
        message: `${name} would go to more than ${max} people. Nothing was sent`,
      });
    }

    // The same page again, or a circle. It would never end.
    if (people.size === size) {
      throw new PongError({
        code: "INVALID_CONFIGURATION",
        message: `audience of ${name} returned nobody new. Return the people after the one that it gets, and [] at the end`,
      });
    }

    after = page.at(-1);
  }

  const pages = splitPages([...people]);

  await checkTimes(engine, { who, pages, at });

  for (const page of pages) {
    await send(engine, { name, people: page, input, tx: "none", at });
  }

  return { status: "queued", people: { count: people.size } };
};
