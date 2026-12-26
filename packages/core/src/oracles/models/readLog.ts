import type { Observation } from "@tanstack/oracles";
import { Confirmed } from "src/oracles/types/Confirmed";
import { LastOutcome } from "src/oracles/types/LastOutcome";
import { ProviderRequest } from "src/oracles/types/ProviderRequest";
import { SendAnswer } from "src/oracles/types/SendAnswer";
import type { WorldLog } from "src/oracles/types/WorldLog";
import type { z } from "zod";

/** The observations of the driver, back in their types. */
export const readLog = (trace: Iterable<Observation>): WorldLog => {
  const observations = [...trace];

  const read = <Schema extends z.ZodType>(checkpoint: string, schema: Schema) =>
    observations.flatMap((observation): z.infer<Schema>[] => {
      if (observation.checkpoint !== checkpoint) {
        return [];
      }

      return [schema.parse(observation.value)];
    });

  return {
    requests: read("request", ProviderRequest),
    confirmed: read("confirmed", Confirmed),
    answers: read("answer", SendAnswer),
    outcomes: read("outcome", LastOutcome),
  };
};
