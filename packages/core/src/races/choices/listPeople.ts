import { weigh } from "src/races/choices/weigh";
import type { Sent } from "src/races/types/Sent";
import type { Weighed } from "src/races/types/Weighed";

const MINUTES = [1, 2, 5, 11];

/** What the app and its users do, whatever the servers are busy with. */
export const listPeople = ({ ids, often }: Sent): Weighed[] => [
  ...ids.flatMap((id) => [
    ...weigh(often, [{ type: "send", id, isInside: false }]),
    ...weigh(10, [
      { type: "seen", id },
      { type: "cancel", id },
    ]),
  ]),
  ...weigh(10, [
    { type: "prefer", isOn: false },
    { type: "prefer", isOn: true },
    { type: "trouble", isOn: true },
    { type: "trouble", isOn: false },
  ]),
  ...weigh(5, [{ type: "forget" }]),
  ...MINUTES.flatMap((minutes) => weigh(10, [{ type: "pass", minutes }])),
];
