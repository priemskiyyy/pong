import type { Given } from "src/types/internal/Given";
import type { InputOf } from "src/types/internal/InputOf";
import type { OutputOf } from "src/types/internal/OutputOf";

/** What a caller passes for a schema. */
export type GivenOf<Schema> = Given<InputOf<Schema>, OutputOf<Schema>>;
