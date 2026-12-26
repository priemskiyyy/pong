import type { Row } from "src/development/types/Row";
import type { Json } from "src/types/internal/Json";
import type { Outcome } from "src/types/Outcome";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { Trouble } from "src/types/Trouble";

/** A plugin made it wait, and this is when. */
type Held = { by: string; since: Date } | null;

/** One for each message, without the secrets. */
type Data = { [field: string]: Json }[];

/** The page as data. What happened last comes first, and of what waits, what happens next. */
export type Outbox = {
  now: Date;
  /** How many milliseconds the clock is ahead of the one of this computer. */
  ahead: number;
  sent: (Row & {
    id: string;
    at: Date;
    /** As the person would get it. `null` if another process sent it, and only the store knows. */
    letter: { address: unknown; content: unknown } | null;
    held: Held;
    data: Data;
  })[];
  waiting: (Row & {
    id: string;
    until: Date;
    /** The time, the end of another channel, or its place in a line. */
    for: StoredDelivery["waits"]["for"];
    /** It only goes if this channel fails. */
    unless: string | null;
    held: Held;
    data: Data;
  })[];
  stopped: (Row & {
    id: string;
    at: Date;
    outcome: Outcome<string>;
    held: Held;
    data: Data;
  })[];
  errors: (Row & { at: Date; error: string })[];
  /** What the next ones run into, because somebody asked for it. */
  failing: { channel: string; how: Trouble }[];
};
