import { findNextTime } from "src/engine/time/findNextTime";
import { getLocalTime } from "src/engine/time/getLocalTime";
import { MINUTE } from "src/engine/time/MINUTE";
import { expect, test } from "vitest";

const DAY = 1440;

const find = (now: string, zone: string, time: number) =>
  new Date(findNextTime({ now: Date.parse(now), time, zone })).toISOString();

test.each([
  {
    name: "nine is nine on the day after the clocks changed",
    now: "2026-03-28T12:00:00Z",
    time: 9 * 60,
    next: "2026-03-29T07:00:00.000Z",
  },
  {
    name: "half past two does not exist: an hour later",
    now: "2026-03-28T20:00:00Z",
    time: 150,
    next: "2026-03-29T01:30:00.000Z",
  },
  {
    name: "half past two comes twice: the first one",
    now: "2026-10-25T00:15:00Z",
    time: 150,
    next: "2026-10-25T00:30:00.000Z",
  },
  {
    name: "half past two comes twice, and the first one is over: the second one",
    now: "2026-10-25T00:45:00Z",
    time: 150,
    next: "2026-10-25T01:30:00.000Z",
  },
  {
    name: "it is that late right now: the next one",
    now: "2026-12-23T08:00:30Z",
    time: 9 * 60,
    next: "2026-12-24T08:00:00.000Z",
  },
])("Berlin: $name", ({ now, time, next }) => {
  expect(find(now, "Europe/Berlin", time)).toBe(next);
});

/** Walks from minute to minute until it is that late, or until the clock jumps over that time. */
const walk = (clock: number[], start: number, time: number) => {
  for (let minute = start + 1; minute < clock.length; minute += 1) {
    const last = clock[minute - 1] ?? 0;
    const late = clock[minute] ?? 0;

    if (late === time) {
      return minute;
    }

    if (last < time && time < late) {
      return minute + time - last - 1;
    }
  }

  throw new Error("This walk is too short");
};

test.each([
  { zone: "Europe/Berlin", around: "2026-03-28T00:00:00Z" },
  { zone: "Europe/Berlin", around: "2026-10-24T00:00:00Z" },
  { zone: "America/New_York", around: "2026-10-31T00:00:00Z" },
  // Half an hour of change.
  { zone: "Australia/Lord_Howe", around: "2026-04-04T00:00:00Z" },
  { zone: "Asia/Kolkata", around: "2026-06-01T00:00:00Z" },
])(
  "the same as a walk through every minute: $zone, $around",
  // These are thousands of walks, and a busy machine needs its time for them.
  { timeout: 60_000 },
  ({ zone, around }) => {
    const began = Date.parse(around);

    const clock = Array.from({ length: 4 * DAY }, (_, minute) =>
      getLocalTime(began + minute * MINUTE, zone),
    );

    for (let start = 0; start < 2 * DAY; start += 31) {
      for (let time = 0; time < DAY; time += 30) {
        const now = began + start * MINUTE + 1;

        expect(findNextTime({ now, time, zone })).toBe(
          began + walk(clock, start, time) * MINUTE,
        );
      }
    }
  },
);
