import type { Entity } from "src/types/Entity";
import type { OpenFields } from "src/types/internal/OpenFields";
import type { OutputOf } from "src/types/internal/OutputOf";

/** What `unique` and `group` compare: ids are not loaded yet, and secrets are never compared. */
export type KeyData<Data> = {
  [Name in keyof OpenFields<Data>]: OpenFields<Data>[Name] extends Entity<
    infer Id
  >
    ? { id: Id }
    : OutputOf<OpenFields<Data>[Name]>;
};
