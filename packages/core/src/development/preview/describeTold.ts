import { describeDistance } from "src/development/page/describeDistance";
import { describeMoment } from "src/development/page/describeMoment";
import { describeOutcome } from "src/development/page/describeOutcome";
import type { Shown } from "src/development/preview/types/Shown";

type Clock = { sent: Date; zone: string };
type Held = NonNullable<NonNullable<Shown["told"]>["held"]>;

const UNSEEN = "Not sent if they have seen it by then.";

/** The steps in the order in which they happen. */
const describeSteps = (
  at: Date,
  { by, since }: Held,
  { sent, zone }: Clock,
) => {
  const until = `holds it back until ${describeMoment(at, zone).time}.`;
  const waited = since.getTime() - sent.getTime();

  if (waited <= 0) {
    return `${by} ${until}`;
  }

  return `It waits ${describeDistance(waited)}, and then ${by} ${until}`;
};

/** If it goes and when, or why it does not, and then how that came about. */
export const describeTold = (
  { told, shot }: Pick<Shown, "told" | "shot">,
  clock: Clock,
) => {
  if (told === null && shot.status === "failed") {
    return {
      result: "Cannot be worked out: this example is broken.",
      reason: "",
    };
  }

  if (told === null) {
    return { result: "Cannot be worked out: a plugin threw.", reason: "" };
  }

  const { at, outcome, held } = told;
  const late = at.getTime() - clock.sent.getTime();

  if (outcome.status !== "submitted") {
    return { result: `${describeOutcome(outcome)}.`, reason: "" };
  }

  if (late <= 0) {
    return { result: "Goes at once.", reason: "" };
  }

  const result = `Goes after ${describeDistance(late)}.`;

  if (held === null) {
    return { result, reason: UNSEEN };
  }

  return { result, reason: `${describeSteps(at, held, clock)} ${UNSEEN}` };
};
