import type { Definition } from "src/types/internal/Definition";
import type { IdOf } from "src/types/internal/IdOf";

/** The person of a notification, by id. */
export type Addressee<Described extends Definition> = {
  to: IdOf<Described["read"]>;
};
