import { findTimeOn } from "src/engine/time/findTimeOn";
import { getWallTime } from "src/engine/time/getWallTime";
import { MINUTE } from "src/engine/time/MINUTE";
import { expect, test } from "vitest";

const DAY = 1440;

const find = (day: string, zone: string, time: number) =>
  new Date(findTimeOn({ day: Date.parse(day), time, zone })).toISOString();

test.each([
  {
    name: "nine is nine on the day the clocks change",
    zone: "Europe/Berlin",
    day: "2026-03-29",
    time: 9 * 60,
    found: "2026-03-29T07:00:00.000Z",
  },
  {
    name: "half past two does not exist: an hour later",
    zone: "Europe/Berlin",
    day: "2026-03-29",
    time: 150,
    found: "2026-03-29T01:30:00.000Z",
  },
  {
    name: "half past two comes twice: the first one",
    zone: "Europe/Berlin",
    day: "2026-10-25",
    time: 150,
    found: "2026-10-25T00:30:00.000Z",
  },
  {
    name: "nine in the morning is still yesterday in UTC",
    zone: "Pacific/Kiritimati",
    day: "2026-03-03",
    time: 9 * 60,
    found: "2026-03-02T19:00:00.000Z",
  },
  {
    name: "late in the evening is already tomorrow in UTC",
    zone: "Pacific/Pago_Pago",
    day: "2026-03-03",
    time: 23 * 60,
    found: "2026-03-04T10:00:00.000Z",
  },
  {
    name: "Samoa left out this whole day: the same time on the next one",
    zone: "Pacific/Apia",
    day: "2011-12-30",
    time: 9 * 60,
    found: "2011-12-30T19:00:00.000Z",
  },
])("$zone: $name", ({ zone, day, time, found }) => {
  expect(find(day, zone, time)).toBe(found);
});

/** Walks from minute to minute until the clock on the wall says exactly that, or jumps over it. */
const walk = (walls: number[], wanted: number) => {
  const minute = walls.findIndex((wall) => wall >= wanted);
  const passed = walls[minute - 1];

  if (minute < 1 || passed === undefined) {
    throw new Error("This walk is too short");
  }

  if (walls[minute] === wanted) {
    return minute;
  }

  return minute + (wanted - passed) / MINUTE - 1;
};

test.each([
  { zone: "Europe/Berlin", around: "2026-03-28T00:00:00Z" },
  { zone: "Europe/Berlin", around: "2026-10-24T00:00:00Z" },
  { zone: "America/New_York", around: "2026-10-31T00:00:00Z" },
  // Half an hour of change.
  { zone: "Australia/Lord_Howe", around: "2026-04-04T00:00:00Z" },
  { zone: "Australia/Lord_Howe", around: "2026-10-03T00:00:00Z" },
  // The clocks change at midnight.
  { zone: "America/Santiago", around: "2026-09-05T00:00:00Z" },
  { zone: "Asia/Kolkata", around: "2026-06-01T00:00:00Z" },
])(
  "the same as a walk through every minute: $zone, $around",
  // These are thousands of minutes, and a busy machine needs its time for them.
  { timeout: 60_000 },
  ({ zone, around }) => {
    const began = Date.parse(around) - DAY * MINUTE;

    const walls = Array.from({ length: 5 * DAY }, (_, minute) =>
      getWallTime(began + minute * MINUTE, zone),
    );

    for (const later of [0, 1, 2]) {
      const day = Date.parse(around) + later * DAY * MINUTE;

      for (let time = 0; time < DAY; time += 10) {
        expect(findTimeOn({ day, time, zone })).toBe(
          began + walk(walls, day + time * MINUTE) * MINUTE,
        );
      }
    }
  },
);
