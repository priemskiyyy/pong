import type { Flat } from "src/types/internal/Flat";
import type { OpenData } from "src/types/internal/OpenData";

/** What `content` gets next to the data. `now` is when it is written, and `all` is every message of the group, the newest last. */
export type Around<Data, Person, Kinds> = {
  to: Person;
  now: Date;
  count: number;
  all: Flat<OpenData<Data>>[];
} & (Kinds extends "news" ? { unsubscribe: string } : unknown);
