import { describeDistance } from "src/development/page/describeDistance";
import { DAY } from "src/engine/time/DAY";
import { HOUR } from "src/engine/time/HOUR";
import { MINUTE } from "src/engine/time/MINUTE";
import { expect, test } from "vitest";

test("a distance names its two largest units, and never a wrong one because of a second", () => {
  expect(describeDistance(10_000)).toBe("less than a minute");
  expect(describeDistance(MINUTE)).toBe("1 minute");
  expect(describeDistance(HOUR - 1)).toBe("1 hour");
  expect(describeDistance(DAY + 4 * HOUR + 9 * MINUTE)).toBe("1 day 4 hours");
  expect(describeDistance(3 * DAY + 12 * MINUTE)).toBe("3 days 12 minutes");
});
