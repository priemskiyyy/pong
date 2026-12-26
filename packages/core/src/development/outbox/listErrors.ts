import { describeDelivery } from "src/development/outbox/describeDelivery";
import { isKnown } from "src/development/outbox/isKnown";
import type { Outbox } from "src/development/types/Outbox";
import type { Rows } from "src/development/types/Rows";
import type { Thrown } from "src/development/types/Thrown";
import { describeError } from "src/engine/values/describeError";
import type { AppImplementation } from "src/types/internal/AppImplementation";

export const listErrors = (
  app: AppImplementation,
  rows: Rows,
  errors: Thrown[],
): Outbox["errors"] =>
  errors.flatMap(({ at, delivery, error }) => {
    if (!isKnown(rows, delivery)) {
      return [];
    }

    return [
      { ...describeDelivery(app, delivery), at, error: describeError(error) },
    ];
  });
