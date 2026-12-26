import type { Observation } from "@tanstack/oracles";
import type { z } from "zod";

/** A wrong answer for a calibration: the same trace, but `change` replaces the first observation that it finds something for. `null` leaves one as it is, and an empty list takes it away. */
export const changeFirst = <Schema extends z.ZodType>(
  trace: Iterable<Observation>,
  checkpoint: string,
  schema: Schema,
  change: (value: z.infer<Schema>) => z.infer<Schema>[] | null,
) => {
  let isChanged = false;

  const changed = [...trace].flatMap((observation) => {
    if (isChanged || observation.checkpoint !== checkpoint) {
      return [observation];
    }

    const values = change(schema.parse(observation.value));

    if (values === null) {
      return [observation];
    }

    isChanged = true;

    return values.map((value) => ({ checkpoint, value }));
  });

  if (!isChanged) {
    return undefined;
  }

  return changed;
};
