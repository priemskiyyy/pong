import type { Clock } from "@priemskiyyy/noon";
import type { Picked } from "src/development/preview/types/Picked";
import type { Occasion } from "src/examples/types/Occasion";
import type { NotificationImplementation } from "src/types/internal/NotificationImplementation";
import type { PersonRecord } from "src/types/internal/PersonRecord";

/** What somebody wants to look at. All of it stands in the address of the page. */
export type Choice = {
  name: string;
  notification: NotificationImplementation;
  person: Picked<PersonRecord>;
  occasion: Picked<Occasion>;
  /** When it is sent, where the person is. */
  clock: Clock;
  /** What the person wants, for each channel, or `null` if nobody can choose. */
  wants: Map<string, boolean> | null;
};
