import { Client } from "pg";
import { fromTime } from "src/rows/fromTime";
import { toTime } from "src/rows/toTime";
import { expect, test } from "vitest";

const moments = [
  { about: "now", time: Date.parse("2026-12-24T12:00:00.123Z") + 0.456 },
  { about: "on the second", time: Date.parse("2026-12-24T12:00:00Z") },
  { about: "a hundred years ago", time: Date.parse("1926-06-01T00:00:00Z") },
  { about: "the first of all days", time: Date.parse("0001-01-02T00:00:00Z") },
  { about: "the last of all days", time: Date.parse("9999-12-31T23:59:59Z") },
];

const zones = [
  "UTC",
  // The year 9999 ends an hour earlier here, so it is written with five digits.
  "Europe/Berlin",
  // These had seconds in their offset, one to the east and one to the west, and one until 1972.
  "Europe/Amsterdam",
  "Africa/Monrovia",
  "Asia/Kathmandu",
  "America/St_Johns",
];

test.each(zones)(
  "every moment comes back as it was, whatever the zone of the connection: %s",
  async (zone) => {
    const client = new Client({ options: `-c TimeZone=${zone}` });

    await client.connect();

    try {
      for (const { about, time } of moments) {
        const { rows } = await client.query<{ time: string }>(
          "select to_json($1::text::timestamptz) #>> '{}' as time",
          [toTime(time)],
        );

        expect(fromTime(rows[0]?.time ?? ""), about).toBe(time);
      }
    } finally {
      await client.end();
    }
  },
);

test("what is no time is an error, and never a time that nobody can compare", () => {
  expect(() => fromTime("infinity")).toThrow('"infinity" is no time');
});
