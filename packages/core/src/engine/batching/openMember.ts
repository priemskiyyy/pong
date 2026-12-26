import { readBody } from "src/engine/delivering/readBody";
import { getRequest } from "src/engine/getRequest";
import { reportThrow } from "src/engine/reportThrow";
import { withPatience } from "src/engine/values/withPatience";
import type { BatchMember } from "src/types/internal/BatchMember";
import type { Engine } from "src/types/internal/Engine";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** Reads what one delivery of this batch says. Nothing, if it is not a part of it any more. */
export const openMember = async (
  engine: Engine,
  id: string,
  delivery: StoredDelivery,
): Promise<BatchMember[]> => {
  const request = getRequest(delivery);

  if (request?.batch !== id) {
    return [];
  }

  try {
    const body = await withPatience(engine.environment.patience, () =>
      readBody(engine.app, request),
    );

    return [{ delivery, request, body }];
  } catch (error) {
    reportThrow(engine, delivery, error);

    return [{ delivery, request, body: null }];
  }
};
