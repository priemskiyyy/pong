import type { Definition } from "src/types/internal/Definition";
import type { IsUnion } from "src/types/internal/IsUnion";

/** A notification that is one thing on some days and another thing on others. `notification()` cannot say so, or an editor would offer nothing for `kind` and `to`. */
export type Undecided<Described extends Definition> =
  | (IsUnion<Described["kind"]> extends true
      ? "One notification has one kind. Write two notifications"
      : never)
  | (IsUnion<Described["who"]> extends true
      ? "One notification has one kind of person. Write two notifications"
      : never);
