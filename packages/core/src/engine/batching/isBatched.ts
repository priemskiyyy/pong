import { readBody } from "src/engine/delivering/readBody";
import { toMessages } from "src/engine/delivering/toMessages";
import { reportThrow } from "src/engine/reportThrow";
import type { Engine } from "src/types/internal/Engine";
import type { StoredRequest } from "src/types/internal/StoredRequest";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** May its provider get it together with others? It is asked about exactly what would go out. Alone is always right, so that is also the answer if nobody can say. */
export const isBatched = async (
  engine: Engine,
  delivery: StoredDelivery,
  request: Pick<StoredRequest, "key" | "expires" | "body">,
) => {
  const { batch } = engine.app.channels.get(delivery.channel) ?? {};

  if (batch === undefined || batch === null) {
    return false;
  }

  const { fits } = batch;

  if (fits === null) {
    return true;
  }

  try {
    const body = await readBody(engine.app, { ...request, isSealed: false });

    return toMessages(request, body).every((message) => fits(message) === true);
  } catch (error) {
    reportThrow(engine, delivery, error);

    return false;
  }
};
