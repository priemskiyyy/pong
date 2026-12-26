import type { Notification } from "src/types/Notification";

/** The switches of one notification for one kind of person. `never`, if there is nothing to switch. */
export type Switchable<Served, Who> =
  Served extends Notification<infer Described>
    ? Described["who"] extends Who
      ? Described["kind"] extends "urgent"
        ? never
        : { [Name in Described["channels"]]: boolean }
      : never
    : never;
