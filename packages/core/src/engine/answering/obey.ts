import { readSwitches } from "src/engine/answering/readSwitches";
import { findSeen } from "src/engine/person/findSeen";
import { prefer } from "src/engine/person/prefer";
import { stopMessages } from "src/engine/person/stopMessages";
import type { Asking } from "src/types/internal/Asking";
import type { Engine } from "src/types/internal/Engine";
import type { Order } from "src/types/internal/Order";
import { PongError } from "src/utils/PongError";

/** Does what the app has asked for. */
export const obey = async (
  engine: Engine,
  { who, person }: Asking,
  order: Order,
) => {
  const { app } = engine;

  if (order.type === "seen") {
    return stopMessages(engine, "seen", findSeen(person, order));
  }

  if (!app.plugins.some(({ unlocks }) => unlocks?.type === "preferences")) {
    throw new PongError({
      code: "INVALID_DATA",
      message: "No switch does anything without preferences() in plugins",
    });
  }

  return prefer(engine, person, readSwitches({ app, who }, order));
};
