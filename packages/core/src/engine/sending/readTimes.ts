import { is, noon } from "@priemskiyyy/noon";
import { loadPeople } from "src/engine/people/loadPeople";
import { CENTURY } from "src/engine/time/CENTURY";
import { readClock } from "src/engine/time/readClock";
import { isDate } from "src/engine/values/isDate";
import type { At } from "src/types/At";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import { PongError } from "src/utils/PongError";

/** What it means in a zone. */
const readAt = (at: At): ((now: number, zone: string) => number) => {
  if (isDate(at)) {
    const moment = at.getTime();

    if (Number.isNaN(moment)) {
      throw new PongError({ code: "INVALID_DATA", message: "at is no date" });
    }

    return () => moment;
  }

  if (at.next !== undefined) {
    const clock = readClock(at.next);

    return (now, zone) => {
      const place = noon(zone, { now: () => now });

      return place.next(clock).getTime();
    };
  }

  const { on: day } = at;

  if (!is.day(day)) {
    throw new PongError({
      code: "INVALID_DATA",
      message: `"${day}" is not a day. Write for example "2026-03-03"`,
    });
  }

  const clock = readClock(at.time);

  return (_, zone) => noon(zone).at(day, clock).getTime();
};

/** Says when it goes out to each of these people. A time of the day is one where they are, and UTC for somebody whom `people` does not know yet. A date can come from anywhere, so it is looked at closely: one that the database cannot keep would break the transaction of the app. */
export const readTimes = async (
  app: AppImplementation,
  { who, people, at }: { who: string; people: string[]; at: At | undefined },
): Promise<(person: string, now: number) => number> => {
  if (at === undefined) {
    return (_, now) => now;
  }

  const toTime = readAt(at);

  // A moment is the same for everybody, so nobody is asked where they are.
  const known = isDate(at) ? null : await loadPeople(app, who, people);

  const findTime = (person: string, now: number) => {
    const zone = known?.get(person)?.zone ?? "UTC";

    try {
      return toTime(now, zone);
    } catch (cause) {
      throw new PongError({
        code: "INVALID_DATA",
        message: `Nobody knows the zone "${zone}" of ${person}`,
        cause,
      });
    }
  };

  return (person, now) => {
    const time = findTime(person, now);

    if (Math.abs(time - now) > CENTURY) {
      throw new PongError({
        code: "INVALID_DATA",
        message: "at is more than a hundred years away",
      });
    }

    if (isDate(at)) {
      return time;
    }

    // Whoever names a day cannot know for whom it is over. Counted from then, it could be worth nothing by now.
    return Math.max(time, now);
  };
};
