import { obey } from "src/engine/answering/obey";
import { readJson } from "src/engine/answering/readJson";
import { readOrder } from "src/engine/answering/readOrder";
import { toResponse } from "src/engine/answering/toResponse";
import type { Asking } from "src/types/internal/Asking";
import type { Engine } from "src/types/internal/Engine";
import { PongError } from "src/utils/PongError";

const JSON_TYPE = /^application\/json\s*(?:;|$)/i;

export const answerOrder = async (
  engine: Engine,
  me: Asking,
  request: Request,
) => {
  // A form on another site can send the cookies of this person, but never this type. A browser would ask first.
  if (!JSON_TYPE.test(request.headers.get("content-type") ?? "")) {
    return toResponse(415, { error: "Send application/json" });
  }

  const body = await readJson(request);
  const order = body === null ? null : readOrder(body);

  if (order === null || typeof body?.person !== "string") {
    return toResponse(400, { error: "Nobody knows what this should change" });
  }

  if (body.person !== me.badge) {
    return toResponse(409, { error: "Somebody else has signed in since then" });
  }

  try {
    await obey(engine, me, order);
  } catch (error) {
    if (error instanceof PongError && error.code === "INVALID_DATA") {
      return toResponse(400, { error: error.message });
    }

    throw error;
  }

  return toResponse(200, { status: "done" });
};
