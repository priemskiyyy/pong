import type { PeopleOf } from "src/types/internal/PeopleOf";

/** Somebody of each kind, or a notification for that kind has nobody to be shown to. */
export type AudienceOf<App> = Required<PeopleOf<App>>;
